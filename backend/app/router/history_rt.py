from service.conversation import authenticated_user, require_session
from fastapi import APIRouter, Depends, HTTPException, Query, Security
from fastapi.responses import Response
from sqlalchemy.orm import Session
from utils.database import get_db
from models.message import KnowledgeBase
from schemas.message import FilestResponse , SessionListResponse, SessionResponse
from fastapi_jwt import JwtAuthorizationCredentials
from service.auth import access_security
from typing import List
from sqlalchemy import text ,select
from urllib.parse import unquote
from service.document_operations import delete_document
import json

router = APIRouter()

############################
#   获取文档列表
############################

@router.get("/get_files", response_model=List[FilestResponse])
async def get_documents_by_user_id(
    credentials: JwtAuthorizationCredentials = Security(access_security),
    db: Session = Depends(get_db)
):
    """
    获取用户上传的文档列表，需要用户认证
    """
    try:
        # 从 token 中获取用户 ID
        user_id = str(credentials.subject.get("user_id"))
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")

        # 构建查询语句
        stmt = select(KnowledgeBase).where(KnowledgeBase.user_id == user_id)
        
        # 执行查询
        result = db.execute(stmt).scalars().all()

        # 如果没有找到文档，返回空列表
        if not result:
            return []

        # 将查询结果转换为 Pydantic 模型
        documents = [
            FilestResponse(
                user_id=row.user_id,
                file_name=row.file_name,
                created_at=row.created_at.isoformat(),
                updated_at=row.updated_at.isoformat()
            )
            for row in result
        ]

        return documents

    except HTTPException as e:
        raise e
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to retrieve documents: {str(e)}"
        )

############################
#   删除文档
############################

@router.delete("/delete_file/{file_name}")
async def delete_document_endpoint(
    file_name: str,
    credentials: JwtAuthorizationCredentials = Security(access_security),
    db: Session = Depends(get_db)
):
    try:
        # URL 解码文件名
        decoded_file_name = unquote(file_name)
        
        user_id = str(credentials.subject.get("user_id"))
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")

        # 调用 service 层的删除方法
        result = delete_document(user_id, decoded_file_name, db)
        
        if result["status"] == "error":
            raise HTTPException(status_code=404, detail=result["message"])
            
        return {"message": result["message"]}

    except HTTPException as e:
        raise e
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/get_messages")
async def get_messages_by_session_id(
    session_id: str,
    credentials: JwtAuthorizationCredentials = Security(access_security),
    db: Session = Depends(get_db)
):
    try:
        user_id = authenticated_user(credentials)
        require_session(db, session_id, user_id)

        # 查询 messages 表中对应 session_id 的消息
        messages_data = db.execute(
            text("SELECT message_id, session_id, user_question, model_answer, documents, recommended_questions, think, created_at FROM messages WHERE session_id = :session_id ORDER BY created_at, message_id"),
            {"session_id": session_id}
        ).fetchall()

        # 构造返回数据
        messages = []
        for message in messages_data:
            messages.append(
                {
                    "message_id": message.message_id,
                    "session_id": message.session_id,
                    "user_question": message.user_question,
                    "model_answer":message.model_answer,
                    "documents" : message.documents,
                    "recommended_questions" : message.recommended_questions,
                    "think" : message.think,
                    "created_at": message.created_at.strftime("%Y-%m-%d %H:%M:%S")
                }
            )

        return messages

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to retrieve messages: {str(e)}"
        )
    
@router.get("/get_sessions", response_model=SessionListResponse)
async def get_sessions_by_user_id(
    credentials: JwtAuthorizationCredentials = Security(access_security),
    db: Session = Depends(get_db)
):
    try:
        user_id = str(credentials.subject.get("user_id"))
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")


        # 查询 sessions 表中对应 user_id 的所有会话
        sessions_data = db.execute(
            text(
                "SELECT s.* FROM sessions AS s WHERE s.user_id = :user_id "
                "AND EXISTS (SELECT 1 FROM messages AS m WHERE m.session_id = s.session_id) "
                "ORDER BY s.updated_at DESC, s.created_at DESC, s.session_id DESC"
            ),
            {"user_id": user_id}
        ).fetchall()

        # 构造返回数据
        sessions = []
        for session in sessions_data:
            sessions.append(
                SessionResponse(
                    session_id=session.session_id,
                    session_name=session.session_name,
                    user_id=session.user_id,
                    created_at=session.created_at.strftime("%Y-%m-%d %H:%M:%S"),
                    updated_at=session.updated_at.strftime("%Y-%m-%d %H:%M:%S")
                )
            )

        return {"user_id": user_id, "sessions": sessions}

    except HTTPException as e:
        raise e
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )

############################
#   导出会话为 Markdown 报告
############################

@router.get("/export")
async def export_session(
    session_id: str = Query(..., description="会话ID"),
    credentials: JwtAuthorizationCredentials = Security(access_security),
    db: Session = Depends(get_db)
):
    """
    导出指定会话的对话记录为 Markdown 报告。
    包含：会话标题、每个问答对（问题 + 引文列表 + 回答 + 思考过程）、推荐问题。
    """
    try:
        session = require_session(db, session_id, authenticated_user(credentials))

        # 查询 messages 表
        messages_data = db.execute(
            text("SELECT session_id, user_question, model_answer, documents, recommended_questions, think, created_at FROM messages WHERE session_id = :session_id ORDER BY created_at"),
            {"session_id": session_id}
        ).fetchall()

        if not messages_data:
            raise HTTPException(status_code=404, detail="Session not found or no messages")

        session_name = session.session_name

        # 拼接 Markdown
        lines = []
        lines.append(f"# {session_name}")
        lines.append("")
        lines.append(f"> 会话ID：{session_id}")
        lines.append(f"> 导出时间：{messages_data[-1].created_at.strftime('%Y-%m-%d %H:%M:%S') if messages_data[0].created_at else ''}")
        lines.append("")
        lines.append("---")
        lines.append("")

        for idx, msg in enumerate(messages_data, 1):
            # 问题
            user_q = msg.user_question or ""
            lines.append(f"## {idx}. 提问")
            lines.append("")
            lines.append(user_q)
            lines.append("")

            # 引文
            if msg.documents:
                try:
                    docs = json.loads(msg.documents) if isinstance(msg.documents, str) else msg.documents
                    if docs:
                        lines.append("### 引文")
                        lines.append("")
                        for i, doc in enumerate(docs, 1):
                            doc_name = doc.get("document_name", "未知文档")
                            content = doc.get("content_with_weight", "")
                            # 截取前 200 字作为摘要
                            snippet = content[:200] + ("..." if len(content) > 200 else "")
                            lines.append(f"**[{i}] {doc_name}**")
                            if doc.get("page_num_int"):
                                pages = "、".join(map(str, doc["page_num_int"]))
                                lines.append(f"原文页码：{pages}")
                            if doc.get("source_url"):
                                lines.append(f"来源：<{doc['source_url']}>")
                            lines.append("")
                            lines.append(f"> {snippet}")
                            lines.append("")
                except (json.JSONDecodeError, TypeError) as e:
                    lines.append(f"<!-- 引文解析失败: {e} -->")
                    lines.append("")

            # 思考过程
            if msg.think:
                lines.append("<details><summary>思考过程</summary>")
                lines.append("")
                lines.append(msg.think)
                lines.append("")
                lines.append("</details>")
                lines.append("")

            # 回答
            lines.append("### 回答")
            lines.append("")
            lines.append(msg.model_answer or "")
            lines.append("")

            # 推荐问题
            if msg.recommended_questions:
                try:
                    rqs = json.loads(msg.recommended_questions) if isinstance(msg.recommended_questions, str) else msg.recommended_questions
                    if rqs:
                        lines.append("### 推荐问题")
                        lines.append("")
                        for q in rqs:
                            lines.append(f"- {q}")
                        lines.append("")
                except (json.JSONDecodeError, TypeError):
                    pass

            lines.append("---")
            lines.append("")

        md_content = "\n".join(lines)

        return Response(
            content=md_content.encode("utf-8"),
            media_type="text/markdown; charset=utf-8",
            headers={
                "Content-Disposition": f'attachment; filename="session_{session_id}.md"'
            }
        )

    except HTTPException as e:
        raise e
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to export session: {str(e)}"
        )