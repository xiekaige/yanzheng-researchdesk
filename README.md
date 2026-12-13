# 研证 · 研报研究工作台

一个独立工程，保留第六周的研报知识库和问答页面，接入第七周的 Agent 规划、联网检索、证据去重与反思流程。

## 正式运行

1. 启动 Docker Desktop；在 `backend` 复制 `.env.example` 为 `.env`，填写 `DASHSCOPE_API_KEY` 和独立随机的 `JWT_SECRET_KEY`（至少 32 个字符）。对话模型默认使用 `qwen-plus`，可设置 `DASHSCOPE_CHAT_MODEL`。联网研究填写 `SERPER_API_KEY`，留空时深度研究仅检索用户研报。使用联网搜索时，请输入可提交给公网搜索服务的问题。
2. ONNX 模型、中文词典和 NLTK 数据需自行准备。模型与词典可按 [deepdoc 资源清单](backend/app/service/core/rag/res/README.md) 补齐。可使用有权使用的公开财报作为 PDF 样例。
3. 在 `backend` 运行 `docker compose up -d --build`，用 `docker compose logs -f api` 查看启动过程。服务使用独立的 `researchdesk` Compose 项目、数据卷和 API 端口 8001。
4. 在 `frontend` 复制 `.env.example` 为 `.env`，运行 `npm.cmd ci` 和 `npm.cmd run dev`。打开 [正式前端](http://localhost:5182/)，注册后在「知识库」上传样例 PDF，再到对话页切换模式。
5. 可以问「宁德时代和比亚迪的年报或半年报披露了哪些经营变化？联网补充各自的行业背景，并区分资料的披露日期与统计口径。」

正式模式通过 DashScope 规划动作和检查缺口，使用当前用户的 Elasticsearch 索引检索研报，使用 Serper 查询公开来源。支持读取巨潮资讯、上交所的公告 PDF 及新浪财经公告网页版，引用时区分公告原文和搜索摘要。网络或原文解析失败时，继续使用可用的摘要和研报证据。远程精排默认使用 `qwen3-rerank`，可通过 `DASHSCOPE_RERANK_MODEL` 设置，服务不可用时回退到本地混合排序。

同一会话会读取最近 4 轮已保存的问答，为追问补全公司、指标和报告期，并按本轮证据重新回答。新对话有独立上下文。会话详情、继续问答、导出和会话文档接口都校验当前账号归属。

[课程底座说明](课程底座说明.md)记录了原项目的架构、评测和部署排查。端口与启动方式以本页为准。

## Cloudflare Pages

从 GitHub 导入此仓库，框架选 Vite，根目录设为 `frontend`，构建命令 `npm run build`，输出目录 `dist`。

公开架构页位于 `/about`。若要展示实时上传、登录和问答，将 `VITE_API_BASE` 设为独立后端的 HTTPS 地址。Cloudflare Pages 构建发布 React 前端，FastAPI、Elasticsearch、PostgreSQL 和 Redis 由后端环境运行。模型服务密钥和 JWT 签名密钥仅配置在后端。

