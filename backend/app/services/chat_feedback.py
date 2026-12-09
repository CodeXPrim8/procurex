"""Store thumbs on assistant replies and turn them into buyer-memory notes."""
from __future__ import annotations

import hashlib
from datetime import datetime
from typing import Optional

from sqlalchemy.orm import Session

from ..models.chat import ChatFeedback


def content_key(text: str) -> str:
    return hashlib.sha256((text or "").strip().encode("utf-8")).hexdigest()[:32]


def format_feedback_notes(db: Session, user_id: Optional[int]) -> str:
    if not user_id:
        return ""
    rows = db.query(ChatFeedback).filter(ChatFeedback.user_id == user_id).all()
    if not rows:
        return ""
    ups = [row for row in rows if row.rating == "up"]
    downs = [row for row in rows if row.rating == "down"]
    parts = [f"Reply feedback from this buyer: {len(ups)} helpful, {len(downs)} not helpful."]
    if ups:
        latest = max(ups, key=lambda row: row.updated_at or row.created_at or datetime.min)
        snippet = (latest.content or "").strip().replace("\n", " ")[:220]
        if snippet:
            parts.append(f"A reply they marked helpful: {snippet}")
    if downs:
        latest = max(downs, key=lambda row: row.updated_at or row.created_at or datetime.min)
        snippet = (latest.content or "").strip().replace("\n", " ")[:220]
        if snippet:
            parts.append(f"A reply they marked not helpful: {snippet}")
    return " ".join(parts)


def record_feedback(
    db: Session,
    user_id: int,
    *,
    rating: Optional[str],
    content: str,
    session_key: Optional[str] = None,
    message_id: Optional[int] = None,
) -> Optional[str]:
    text = (content or "").strip()
    if not text or text == "...":
        return None
    key = content_key(text)
    row = (
        db.query(ChatFeedback)
        .filter(ChatFeedback.user_id == user_id, ChatFeedback.content_key == key)
        .first()
    )
    value = (rating or "").strip().lower()
    if value not in {"up", "down"}:
        if row:
            db.delete(row)
            db.commit()
        return None
    if not row:
        row = ChatFeedback(user_id=user_id, content_key=key)
        db.add(row)
    row.rating = value
    row.content = text[:2000]
    row.session_key = str(session_key)[:80] if session_key else None
    row.message_id = message_id
    row.updated_at = datetime.utcnow()
    db.commit()
    return value
