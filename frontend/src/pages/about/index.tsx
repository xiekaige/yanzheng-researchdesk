import { Link } from 'react-router-dom'
import styles from './index.module.scss'

const stages = [
  ['解析入库', 'ONNX 版面分析和 OCR 读取 PDF，切片保存页码和向量，写入账号隔离的 Elasticsearch 索引。'],
  ['混合检索', 'kNN 和 BM25 按 0.6 / 0.4 融合，使用 qwen3-rerank 精排，远程异常时回退至本地混合排序。'],
  ['双源研究', 'Agent 规划检索动作，调用知识库和 Serper，读取受支持的公开公告原文并检查证据缺口。'],
  ['带引文回答', 'SSE 流式输出，引用绑定原文页码和网页链接。最近 4 轮同会话问答用来理解追问。'],
]

export default function About() {
  const connected = Boolean(import.meta.env.VITE_API_BASE?.trim())

  return (
    <main className={styles.about}>
      <header className={styles.header}>
        <div className={styles.brand}>研证</div>
        {connected && <Link to="/">进入工作台</Link>}
      </header>
      <section className={styles.hero} aria-labelledby="project-title">
        <h1 id="project-title">研报问答与深度研究</h1>
        <p>课程项目二次开发，将研报检索、联网核对与多轮追问放在同一个工作台。</p>
      </section>
      <section aria-labelledby="pipeline-title">
        <h2 id="pipeline-title">从 PDF 到带引文的回答</h2>
        <ol className={styles.pipeline}>
          {stages.map(([title, description]) => (
            <li key={title}><h3>{title}</h3><p>{description}</p></li>
          ))}
        </ol>
      </section>
      <section className={styles.details} aria-labelledby="evaluation-title">
        <div>
          <h2 id="evaluation-title">检索评测</h2>
          <p>用 3 份研报和 10 条标注问题比较权重。向量权重从 0.6 调到 0.9 时，Hit@1 由 50% 提升至 70%，Hit@3 和 Hit@5 均为 80%。结果来自原始小样本评测。</p>
        </div>
        <div>
          <h2>运行方式</h2>
          <p>React 前端调用 FastAPI。后端用 Docker Compose 编排 API、Elasticsearch、PostgreSQL 和 Redis。读取、继续和导出会话时校验账号归属。</p>
          {!connected && <p className={styles.status}>这个部署目前展示项目架构。实时问答需要配置 HTTPS 后端。</p>}
        </div>
      </section>
    </main>
  )
}
