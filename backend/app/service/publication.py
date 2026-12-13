"""Read a bounded excerpt from supported public announcement websites."""
from io import BytesIO
import logging
import re
import time
from urllib.parse import urljoin, urlsplit

from lxml import html
from pypdf import PdfReader
import requests
from requests.adapters import HTTPAdapter
from urllib3.util import Retry


log = logging.getLogger(__name__)
MAX_BYTES = 6 * 1024 * 1024
MAX_EXCERPT = 4400
SINA_HOSTS = {"money.finance.sina.com.cn", "vip.stock.finance.sina.com.cn"}
METRIC = re.compile(r"营业(?:总)?收入|归母净利润|归属于(?:上市公司|母公司)股东的净利润|主要财务数据")


def supported_publication(url):
    try:
        parsed = urlsplit(url)
        if (
            parsed.scheme != "https" or parsed.username is not None
            or parsed.port not in (None, 443)
        ):
            return False
    except ValueError:
        return False
    if parsed.hostname in SINA_HOSTS:
        return parsed.path == "/corp/view/vCB_AllBulletinDetail.php"
    if parsed.hostname == "static.cninfo.com.cn":
        return bool(re.fullmatch(r"/finalpage/\d{4}-\d{2}-\d{2}/[A-Za-z0-9_-]+\.pdf", parsed.path, re.I))
    if parsed.hostname == "static.sse.com.cn":
        return bool(re.fullmatch(r"/disclosure/listedinfo/announcement/c/new/\d{4}-\d{2}-\d{2}/[A-Za-z0-9_-]+\.pdf", parsed.path, re.I))
    return False


def read_publication(url):
    """Only fetch known publication paths, including each redirect, without credentials."""
    deadline = time.monotonic() + 10
    with requests.Session() as session:
        session.mount("https://", HTTPAdapter(max_retries=Retry(total=1, read=0, backoff_factor=0.2)))
        session.headers["User-Agent"] = "ResearchDesk/1.0 (public announcement reader)"
        for _ in range(3):
            if not supported_publication(url):
                raise ValueError("Publication URL outside supported scope")
            with session.get(url, stream=True, timeout=(3, 4), allow_redirects=False) as response:
                if 300 <= response.status_code < 400 and response.headers.get("Location"):
                    url = urljoin(url, response.headers["Location"])
                    continue
                response.raise_for_status()
                mime = response.headers.get("Content-Type", "").lower()
                if "pdf" not in mime and "html" not in mime and "octet-stream" not in mime:
                    raise ValueError("Unsupported publication type")
                buffer = BytesIO()
                for chunk in response.iter_content(16384):
                    if time.monotonic() > deadline or buffer.tell() + len(chunk) > MAX_BYTES:
                        raise ValueError("Publication read limit reached")
                    buffer.write(chunk)
                return buffer.getvalue(), url
    raise ValueError("Too many publication redirects")


def clean(text):
    return " ".join(text.split())


def select_excerpt(lines, query):
    keywords = set(re.findall(r"[a-zA-Z\d]{2,}|[\u4e00-\u9fff]{2,}", query)) - {"报告", "公告"}
    candidates = []
    seen = set()
    for offset, line in enumerate(lines):
        line = clean(line)[:380]
        if len(line) < 8 or line in seen:
            continue
        seen.add(line)
        priority = 6 * bool(METRIC.search(line)) + sum(word in line for word in keywords)
        if METRIC.search(line) and re.search(r"\d[\d,]{2,}", line):
            priority += 4
        candidates.append((priority, offset, line))
    selected = sorted(candidates, key=lambda item: (-item[0], item[1]))[:25]
    return "\n".join(line for _, _, line in sorted(selected, key=lambda item: item[1]))[:MAX_EXCERPT]


def extract_publication(body, query):
    if body.lstrip().startswith(b"%PDF"):
        reader = PdfReader(BytesIO(body), strict=False)
        passages = []
        for page_number, page in enumerate(reader.pages[:8], 1):
            text = page.extract_text() or ""
            score = len(METRIC.findall(text))
            if text.strip():
                passages.append((score, page_number, text))
        if not passages:
            return "", []
        best = sorted(passages, key=lambda item: (-item[0], item[1]))[:2]
        excerpt = "\n\n".join(
            f"公告 PDF 第 {num} 页\n{select_excerpt(text.splitlines(), query)[:2000]}"
            for _, num, text in best
        )
        return excerpt[:MAX_EXCERPT], [num for _, num, _ in best]
    document = html.fromstring(body)
    blocks = document.xpath('//*[@id="content" or @id="stockholder_info"]') or [document]
    lines = [
        " ".join(node.itertext())
        for block in blocks
        for node in block.xpath(".//tr | .//p | .//h1 | .//h2 | .//h3")
    ]
    return select_excerpt(lines, query), []


def enrich_publications(results, query):
    examined = 0
    for result in results:
        url = result["source_url"]
        if not supported_publication(url):
            continue
        examined += 1
        try:
            body, final_url = read_publication(url)
            excerpt, pages = extract_publication(body, query)
            if excerpt:
                result.update(
                    content_with_weight=excerpt,
                    source_url=final_url,
                    page_num_int=pages,
                    evidence_kind="publication",
                )
        except Exception as exc:
            log.info("Public source kept as search snippet (%s)", type(exc).__name__)
        if examined >= 2:
            break
    return results
