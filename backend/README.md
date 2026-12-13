# 研报智答（rag-research）后端服务

基于 RAG（检索增强生成）技术的研报智能问答后端，支持多种文档格式解析、向量+关键词混合检索与流式问答。

## 🚀 快速启动

### 环境要求

- Docker 和 Docker Compose
- 至少 4GB 可用内存
- 10GB 可用磁盘空间

### 启动步骤

1. **进入后端目录**
```bash
cd backend
```

2. **准备 .env 配置文件**
```bash
cp .env.example .env
# 编辑 .env，填入 DASHSCOPE_API_KEY
```

3. **准备 nltk_data**

将 NLTK 语料（wordnet、omw-1.4、punkt、punkt_tab）放到项目根目录下的 `nltk_data/` 文件夹，docker-compose 已将其挂载进容器。

4. **启动所有服务**
```bash
# 启动所有服务（首次启动会自动构建镜像）
docker compose up -d --build

# 查看服务状态
docker compose ps

# 查看日志
docker compose logs -f api
```

5. **验证服务**
```bash
curl http://localhost:8000/docs
```

### 服务说明

| 服务 | 容器名 | 说明 |
|---|---|---|
| api | rag-research-api | FastAPI 主应用（端口 8000） |
| pg | rag-research-pg | PostgreSQL 15 数据库（库名 rag_research） |
| es01 | rag-research-es-01 | Elasticsearch 8.11 向量检索引擎 |
| redis | rag-research-redis | Redis 7 缓存 |

### 停止服务

```bash
# 停止所有服务
docker compose down

# 停止并删除数据卷（注意：这会清空数据库与 ES 中的所有数据）
docker compose down -v
```

## 🔧 开发调试

```bash
# 查看特定服务日志
docker compose logs -f api
docker compose logs pg
docker compose logs es01

# 进入容器调试
docker compose exec api bash
docker compose exec pg psql -U postgres -d rag_research

# 仅重新构建应用服务
docker compose build api
docker compose up -d api
```

## 📋 常见问题

1. **端口被占用**：确保 8000 端口未被其他程序占用
2. **内存不足**：Elasticsearch 需要至少 1GB 内存，建议系统有 4GB+ 可用内存
3. **首次启动慢**：首次启动需要下载镜像和初始化数据，请耐心等待

## 🎯 访问地址

- API 文档: http://localhost:8000/docs
