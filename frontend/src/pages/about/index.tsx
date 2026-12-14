import { useState } from 'react'
import { Link } from 'react-router-dom'
import styles from './index.module.scss'

const repositoryUrl = 'https://github.com/xiekaige/yanzheng-researchdesk'
const filingUrl = 'https://static.cninfo.com.cn/finalpage/2023-08-30/1217701616.PDF#page=5'

const sources = [
  {
    id: 'report',
    badge: '研报 · PDF 第 1 页',
    title: '兴证电子 · 世运电路 2023 中报点评',
    excerpt: '投资要点列出上半年营业收入 21.51 亿元、归母净利润 1.96 亿元。',
  },
  {
    id: 'filing',
    badge: '公司公告 · PDF 第 5 页',
    title: '世运电路 2023 年半年度报告',
    excerpt: '主要会计数据（2023 年 1–6 月）列出营业收入 2,150,904,307.48 元、归母净利润 195,957,511.63 元。',
  },
] as const

const documents = [
  ['世运电路 2023 中报点评', '券商研报', '用于研报页码溯源演示'],
  ['宁德时代 2023 年年度报告摘要', '公司公告', '用于三份文档检索复测'],
  ['比亚迪 2023 年半年度报告摘要', '公司公告', '用于三份文档检索复测'],
]

const stages = [
  {
    title: '上传研报',
    description: 'DeepDoc 做版面分析与 OCR。文本切片保留页码和向量，写入账号对应的 Elasticsearch 索引。',
  },
  {
    title: '找出相关段落',
    description: 'kNN 向量检索配合 BM25 关键词匹配。qwen3-rerank 对候选精排，远程异常时改用本地混合排序。',
  },
  {
    title: '深度研究按需查公告',
    description: 'Agent 规划检索动作，由后端校验并调用研报工具与 Serper，再读取受支持的公告原文。',
  },
  {
    title: '生成答案并保留出处',
    description: '后端通过 SSE 输出答案和引文。问答保存在 PostgreSQL，最近 4 轮可用于理解同会话追问。',
  },
]

const views = [
  ['verification', '财务数据交叉核对'],
  ['followup', '同一会话继续追问'],
  ['library', '研报知识库'],
] as const

type View = typeof views[number][0]
type SourceId = typeof sources[number]['id']

function WorkspacePreview() {
  const [view, setView] = useState<View>('verification')
  const [expandedSource, setExpandedSource] = useState<SourceId | null>('report')
  const isVerification = view === 'verification'
  const isLibrary = view === 'library'

  function selectView(next: View) {
    setView(next)
    setExpandedSource('report')
  }

  function toggleSource(source: SourceId) {
    setExpandedSource(current => current === source ? null : source)
  }

  return (
    <div className={styles.workspace}>
      <nav className={styles.sidebar} aria-label="案例切换">
        <div className={styles.sidebarBrand}>
          <span className={styles.brandMark} aria-hidden="true">研</span>
          <span>研证工作台</span>
        </div>
        <p>示例会话</p>
        {views.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={view === id}
            aria-controls="preview-content"
            className={id === 'library' ? styles.libraryButton : undefined}
            onClick={() => selectView(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      <div className={styles.previewContent} id="preview-content">
        <header className={styles.previewHeader}>
          <h3>{isLibrary ? '研报知识库' : '世运电路 · 2023 年中报'}</h3>
          <span>{isLibrary ? '3 份示例文档' : isVerification ? '深度研究' : '研报问答'}</span>
        </header>

        {isLibrary ? (
          <ul className={styles.documentList}>
            {documents.map(([title, kind, usage]) => (
              <li key={title}>
                <span className={styles.fileType} aria-hidden="true">PDF</span>
                <div><strong>{title}</strong><p>{kind} · {usage}</p></div>
              </li>
            ))}
          </ul>
        ) : (
          <div className={styles.conversation}>
            <div className={styles.transcript}>
              {isVerification ? (
                <>
                  <p className={styles.question}>世运电路 2023 年上半年的营业收入和归母净利润是多少？请用公司公告核对。</p>
                  <div className={styles.trace} aria-label="研究步骤">
                    <span>检索研报</span><span>查找公司公告</span><span>核对报告期与金额</span>
                  </div>
                  <div className={styles.answer}>
                    <p className={styles.speaker}>研证助手</p>
                    <p>世运电路 2023 年上半年实现营业收入 <strong>21.51 亿元</strong>，归母净利润 <strong>1.96 亿元</strong>。公告金额换算为亿元并保留两位小数后，与研报第 1 页一致。</p>
                    <div className={styles.citeButtons}>
                      <button type="button" onClick={() => toggleSource('report')} aria-expanded={expandedSource === 'report'} aria-controls="evidence-report">研报第 1 页</button>
                      <button type="button" onClick={() => toggleSource('filing')} aria-expanded={expandedSource === 'filing'} aria-controls="evidence-filing">公告原文</button>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <p className={styles.question}>世运电路 2023 年上半年的营收是多少？</p>
                  <div className={styles.answer}>
                    <p className={styles.speaker}>研证助手</p>
                    <p>营业收入为 <strong>21.51 亿元</strong>，见研报第 1 页。</p>
                  </div>
                  <p className={styles.question}>那归母净利润呢？</p>
                  <p className={styles.rewrite}><strong>本轮检索问题</strong>{' '}世运电路 2023 年上半年的归母净利润是多少？</p>
                  <div className={styles.answer}>
                    <p className={styles.speaker}>研证助手</p>
                    <p>同一报告期的归母净利润为 <strong>1.96 亿元</strong>。</p>
                    <div className={styles.citeButtons}>
                      <button type="button" onClick={() => toggleSource('report')} aria-expanded={expandedSource === 'report'} aria-controls="evidence-report">研报第 1 页</button>
                    </div>
                  </div>
                </>
              )}
            </div>
            <aside className={styles.evidence} aria-label="回答引文">
              <h4>引文</h4>
              {sources.filter(source => isVerification || source.id === 'report').map(source => (
                <div className={styles.source} key={source.id}>
                  <button
                    type="button"
                    aria-controls={`evidence-${source.id}`}
                    aria-expanded={expandedSource === source.id}
                    onClick={() => toggleSource(source.id)}
                  >
                    <span className={styles.sourceType}>{source.badge}</span>
                    <strong>{source.title}</strong>
                    <span className={styles.chevron} aria-hidden="true">{expandedSource === source.id ? '−' : '+'}</span>
                  </button>
                  <div className={styles.sourceBody} id={`evidence-${source.id}`} hidden={expandedSource !== source.id}>
                    <p>{source.excerpt}</p>
                    {source.id === 'filing' && (
                      <a href={filingUrl} target="_blank" rel="noreferrer">在巨潮资讯网查看原文 ↗</a>
                    )}
                  </div>
                </div>
              ))}
            </aside>
          </div>
        )}
      </div>
    </div>
  )
}

export default function About() {
  const connected = Boolean(import.meta.env.VITE_API_BASE?.trim())

  return (
    <main className={styles.about} id="top">
      <header className={styles.siteHeader}>
        <a href="#top" className={styles.wordmark}>
          <span className={styles.brandMark} aria-hidden="true">研</span>
          <span>研证</span>
        </a>
        <nav aria-label="项目导航">
          <a href="#workspace">工作台示例</a>
          <a href="#architecture">系统架构</a>
          <a href={repositoryUrl}>GitHub 源码 <span aria-hidden="true">↗</span></a>
          {connected && <Link to="/">进入工作台</Link>}
        </nav>
      </header>

      <section className={styles.hero} aria-labelledby="project-title">
        <h1 id="project-title">研报问答与公告核对</h1>
        <p>上传 PDF 后，研证先用混合检索找出相关段落，再生成带页码的回答。需要外部佐证时，深度研究模式会调用同一套研报检索，并查询公司公告。</p>
        <div className={styles.heroActions}>
          <a href="#workspace">查看示例对话 <span aria-hidden="true">↓</span></a>
          <a href="#architecture">查看系统架构</a>
        </div>
      </section>

      <section className={styles.section} id="workspace" aria-labelledby="workspace-title">
        <div className={styles.sectionHeading}>
          <h2 id="workspace-title">工作台示例</h2>
          <p>以公开研报和公告整理的交互预览。可切换会话、浏览知识库并展开引文。</p>
        </div>
        <WorkspacePreview />
      </section>

      <section className={styles.section} id="architecture" aria-labelledby="architecture-title">
        <div className={styles.sectionHeading}>
          <h2 id="architecture-title">从 PDF 到可回查的答案</h2>
          <p>普通问答直接检索研报。开启深度研究后，Agent 在同一条问答链路中增加公告查询和证据核对。</p>
        </div>
        <ol className={styles.pipeline}>
          {stages.map(({ title, description }, index) => (
            <li key={title}>
              <span className={styles.stageNumber} aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
              <h3>{title}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ol>
        <div className={styles.architectureNote}>
          <strong>运行环境</strong>
          <p>React 前端通过 FastAPI 访问后端。Docker Compose 编排 API、Elasticsearch、PostgreSQL 和 Redis。知识库、历史会话与报告导出按账号隔离。</p>
        </div>
      </section>

      <section className={styles.evaluation} aria-labelledby="evaluation-title">
        <div>
          <h2 id="evaluation-title">本地检索评测</h2>
          <p>3 份公开文档、10 条标注问题，按文档去重后统计排名。</p>
        </div>
        <dl className={styles.metrics}>
          <div><dt>首位命中 · Hit@1</dt><dd>70% <small>7/10</small></dd></div>
          <div><dt>前五命中 · Hit@5</dt><dd>80% <small>8/10</small></dd></div>
          <div><dt>平均倒数排名 · MRR</dt><dd>0.75</dd></div>
        </dl>
      </section>
      <footer className={styles.footer}>
        <span>研证 · 研报研究工作台</span>
        <a href={repositoryUrl}>浏览项目源码 <span aria-hidden="true">↗</span></a>
      </footer>
    </main>
  )
}
