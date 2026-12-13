#!/bin/bash
set -e

echo "=== 应用启动脚本 ==="

# 等待数据库就绪：容器刚加入 Docker 网络时，内嵌 DNS 可能短暂无法解析 "pg" 主机名
echo "等待 PostgreSQL 就绪..."
python -u - <<'PY'
import os
import sys
import time

from sqlalchemy import create_engine, text

url = os.environ["DATABASE_URL"]
for attempt in range(1, 31):  # 最多重试 30 次，共约 60 秒
    try:
        engine = create_engine(url)
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        print("PostgreSQL 已就绪")
        sys.exit(0)
    except Exception as exc:
        print(f"第 {attempt} 次连接数据库失败: {exc}，2 秒后重试...")
        time.sleep(2)

print("等待数据库就绪超时（60s），终止启动")
sys.exit(1)
PY

# 检查并运行数据库迁移
echo "检查数据库迁移状态..."
python -u - <<'PY'
import os

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, text

engine = create_engine(os.environ["DATABASE_URL"])
with engine.connect() as conn:
    result = conn.execute(
        text("SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'alembic_version')")
    )
    table_exists = result.scalar()

alembic_cfg = Config("alembic.ini")

if not table_exists:
    print("首次部署，标记 baseline...")
    command.stamp(alembic_cfg, "980b32f130df")
    print("Baseline 标记完成")

print("运行数据库迁移...")
command.upgrade(alembic_cfg, "head")
print("数据库迁移完成!")
PY

echo "启动应用服务..."
exec "$@"
