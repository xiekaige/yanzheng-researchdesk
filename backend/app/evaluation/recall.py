"""
检索质量评测脚本

指标：
- hit@k：期望文档是否出现在 top-k 检索结果里（k=1, 3, 5）
- MRR：平均倒数排名（命中排名越靠前分数越高）

用法：
  # 1) 探查模式：先看每个问题检索到什么文档（不需要 expected_doc 准确）
  python -m evaluation.recall --index <user_id> --probe

  # 2) 评测模式：跑指标（expected_doc 必填，支持子串匹配）
  python -m evaluation.recall --index <user_id>

  # 3) 详细模式：每个 case 都打印详情
  python -m evaluation.recall --index <user_id> --verbose

注意：
- expected_doc 支持子串匹配。比如 expected_doc="世运电路" 能匹配
  "世运电路_2023年报.pdf" 这种文件名，不必填完整文件名
- 索引名一般是 user_id（看 chat_rt.py L180 调用 retrieve_content 的方式）
- 改完检索参数（vector_similarity_weight / page_size）后跑一次，
  对比前后指标变化，是量化调参效果最直接的方法
"""
import argparse
import json
import os
import sys
from typing import List, Dict, Tuple

# 让 backend/app 目录在 sys.path 里，方便本地直接跑
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from service.core.retrieval import retrieve_content


DEFAULT_CASES_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "eval_cases.json")


def load_cases(path: str = DEFAULT_CASES_PATH) -> List[Dict]:
    """加载评测用例"""
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def retrieve_top_docs(index_name: str, question: str, top_n: int = 5) -> List[str]:
    """
    对一个问题检索，返回去重保序的前 top_n 个文档名

    一个文档可能被切成多个 chunk 都被召回，对评测来说
    "文档是否命中"比"几个 chunk 命中"更有意义，所以去重
    """
    results = retrieve_content(index_name, question)
    seen: List[str] = []
    for r in results:
        name = r.get("document_name", "")
        if name and name not in seen:
            seen.append(name)
        if len(seen) >= top_n:
            break
    return seen


def is_hit(expected: str, retrieved: List[str]) -> Tuple[bool, int]:
    """
    判断期望文档是否在检索结果里，用子串匹配（双向），返回 (是否命中, 命中排名)

    双向 in 是因为：expected="世运电路" 能匹配 retrieved="世运电路_2023.pdf"；
    expected="2023.pdf" 也能匹配 retrieved="世运电路_2023.pdf"
    未命中时 rank 返回 -1
    """
    if not expected:
        return False, -1
    for i, name in enumerate(retrieved, start=1):
        if expected in name or name in expected:
            return True, i
    return False, -1


def evaluate(
    index_name: str,
    cases: List[Dict],
    k_values: Tuple[int, ...] = (1, 3, 5),
) -> Tuple[Dict, List[Dict]]:
    """
    跑评测，返回 (汇总指标, 每个 case 的详情)
    """
    hits = {k: 0 for k in k_values}
    mrr_sum = 0.0
    details: List[Dict] = []

    for case in cases:
        question = case["question"]
        expected = case.get("expected_doc", "")

        try:
            top_docs = retrieve_top_docs(index_name, question, top_n=max(k_values))
        except Exception as e:
            details.append({
                "question": question,
                "expected_doc": expected,
                "retrieved_docs": [],
                "hit": False,
                "rank": -1,
                "tag": case.get("tag", ""),
                "error": str(e),
            })
            continue

        hit, rank = is_hit(expected, top_docs)

        if hit:
            for k in k_values:
                if rank <= k:
                    hits[k] += 1
            mrr_sum += 1.0 / rank

        details.append({
            "question": question,
            "expected_doc": expected,
            "retrieved_docs": top_docs,
            "hit": hit,
            "rank": rank,
            "tag": case.get("tag", ""),
        })

    n = len(cases)
    summary = {
        "total_cases": n,
        **{f"hit@{k}": hits[k] / n for k in k_values},
        "mrr": mrr_sum / n,
    }
    return summary, details


def probe(index_name: str, cases: List[Dict], top_n: int = 5) -> List[Dict]:
    """
    探查模式：只检索不评指标，输出每个问题检索到什么文档

    用于先看检索效果，再决定 expected_doc 怎么填
    """
    out: List[Dict] = []
    for case in cases:
        question = case["question"]
        try:
            docs = retrieve_top_docs(index_name, question, top_n=top_n)
        except Exception as e:
            docs = [f"<检索失败: {e}>"]
        out.append({
            "question": question,
            "retrieved_docs": docs,
            "tag": case.get("tag", ""),
        })
    return out


def format_summary(summary: Dict) -> str:
    lines = ["=== 评测汇总 ==="]
    lines.append(f"用例总数: {summary['total_cases']}")
    for k in [1, 3, 5]:
        v = summary[f"hit@{k}"]
        lines.append(f"hit@{k}: {v:.2%}")
    lines.append(f"MRR: {summary['mrr']:.4f}")
    return "\n".join(lines)


def format_details(details: List[Dict]) -> str:
    lines = ["", "=== 用例详情 ==="]
    for i, d in enumerate(details, start=1):
        lines.append(f"\n[{i}] {d['tag']}")
        lines.append(f"  问题: {d['question']}")
        lines.append(f"  期望: {d['expected_doc']}")
        lines.append(f"  检索: {d['retrieved_docs']}")
        if d.get("error"):
            lines.append(f"  错误: {d['error']}")
            continue
        status = f"命中 (rank={d['rank']})" if d["hit"] else "未命中"
        lines.append(f"  结果: {status}")
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description="检索质量评测")
    parser.add_argument("--index", required=True, help="ES 索引名（通常是 user_id）")
    parser.add_argument("--cases", default=DEFAULT_CASES_PATH, help="评测用例 JSON 路径")
    parser.add_argument("--probe", action="store_true", help="探查模式：只输出检索结果，不评指标")
    parser.add_argument("--verbose", action="store_true", help="评测模式 + 详情")
    args = parser.parse_args()

    cases = load_cases(args.cases)
    print(f"加载 {len(cases)} 条用例，索引: {args.index}")

    if args.probe:
        results = probe(args.index, cases)
        print("\n=== 探查结果（请根据检索到的文档名填 expected_doc）===")
        for i, r in enumerate(results, start=1):
            print(f"\n[{i}] {r['tag']}")
            print(f"  问题: {r['question']}")
            print(f"  检索: {r['retrieved_docs']}")
        return

    summary, details = evaluate(args.index, cases)
    print(format_summary(summary))
    if args.verbose:
        print(format_details(details))


if __name__ == "__main__":
    main()
