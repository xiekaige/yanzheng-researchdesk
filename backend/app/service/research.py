"""Live providers for the research workflow."""
import json
import logging
import os
from urllib.parse import urlsplit

import requests
from requests.adapters import HTTPAdapter
from urllib3.util import Retry
from openai import OpenAI
from service.publication import enrich_publications


def ask_for_actions(instructions, query):
    client = OpenAI(
        api_key=os.environ["DASHSCOPE_API_KEY"],
        base_url=os.getenv("DASHSCOPE_BASE_URL"),
        max_retries=1,
        timeout=12,
    )
    response = client.chat.completions.create(
        model=os.getenv("RESEARCH_PLANNER_MODEL", "qwen-plus"),
        messages=[
            {"role": "system", "content": instructions + "\n请返回一个 JSON 对象。"},
            {"role": "user", "content": query},
        ],
        response_format={"type": "json_object"},
    )
    return response.choices[0].message.content or "{}"


def rewrite_followup(question, history):
    if not history:
        return question
    try:
        raw = ask_for_actions(
            "将追问改写为独立检索问题。仅在需要时从同一会话补齐公司、指标和时期。"
            "保留提问原本的限制和报告名称，不猜测事实或复制旧答案中的数字。"
            '独立问题原样返回。返回 {"query":"检索问题"}。',
            json.dumps({"history": history, "question": question}, ensure_ascii=False),
        )
        query = json.loads(raw).get("query")
        if isinstance(query, str) and query.strip():
            return query.strip()[:350]
    except Exception as exc:
        logging.getLogger(__name__).warning("Follow-up rewrite failed (%s)", type(exc).__name__)
    return question


def search_serper(query):
    retries = Retry(
        total=2,
        backoff_factor=0.5,
        allowed_methods={"POST"},
        status_forcelist=(502, 503, 504),
        raise_on_status=False,
    )
    with requests.Session() as session:
        session.mount("https://google.serper.dev/", HTTPAdapter(max_retries=retries))
        response = session.post(
            "https://google.serper.dev/search",
            headers={"X-API-KEY": os.environ["SERPER_API_KEY"]},
            json={"q": query, "hl": "zh-cn", "num": 4},
            timeout=(5, 10),
        )
        response.raise_for_status()
    results = []
    for item in response.json().get("organic", [])[:4]:
        url = item.get("link", "")
        excerpt = item.get("snippet", "").strip()
        parsed = urlsplit(url)
        if parsed.scheme in ("https", "http") and parsed.hostname and excerpt:
            results.append({
                "document_id": url,
                "document_name": item.get("title") or parsed.hostname,
                "content_with_weight": excerpt,
                "source_url": url,
                "page_num_int": [],
                "evidence_kind": "snippet",
            })
    return enrich_publications(results, query)
