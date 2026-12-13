"""Session ownership and the bounded context used by a single conversation."""
from fastapi import HTTPException
from sqlalchemy import text


HISTORY_TURNS = 4


def authenticated_user(credentials):
    user_id = credentials.subject.get("user_id")
    if user_id is None:
        raise HTTPException(status_code=401, detail="Invalid authentication credentials")
    return str(user_id)


def require_session(db, session_id, user_id):
    session = db.execute(
        text("SELECT session_name FROM sessions WHERE session_id = :id AND user_id = :owner"),
        {"id": session_id, "owner": user_id},
    ).fetchone()
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")
    return session


def recent_messages(db, session_id, user_id):
    rows = db.execute(
        text(
            "SELECT m.user_question, m.model_answer FROM messages AS m "
            "JOIN sessions AS s ON s.session_id = m.session_id "
            "WHERE s.session_id = :id AND s.user_id = :owner "
            "ORDER BY m.created_at DESC, m.message_id DESC LIMIT :limit"
        ),
        {"id": session_id, "owner": user_id, "limit": HISTORY_TURNS},
    ).fetchall()
    return [
        {"role": role, "content": content}
        for row in reversed(rows)
        for role, content in (
            ("user", row.user_question[:800]),
            ("assistant", row.model_answer[:1200]),
        )
    ]
