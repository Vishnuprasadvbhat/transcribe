"""SQLAlchemy ORM models for users and sessions."""

import uuid
from datetime import datetime, timezone

from sqlalchemy import JSON, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def _uuid() -> str:
    return str(uuid.uuid4())


def _now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    user_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    username: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    # Nullable: OAuth-only users have no local password.
    password_hash: Mapped[str | None] = mapped_column(String(255), default=None)
    email: Mapped[str | None] = mapped_column(String(255), index=True, default=None)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    # Stored when the user grants Gmail send access via Google OAuth.
    google_refresh_token: Mapped[str | None] = mapped_column(Text, default=None)

    # e.g. {"slack_webhook": "...", "email_target": "..."}
    integrations: Mapped[dict] = mapped_column(JSON, default=dict)

    sessions: Mapped[list["Session"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
    )


class Session(Base):
    __tablename__ = "sessions"

    session_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.user_id"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    # recording | processing | completed | failed
    status: Mapped[str] = mapped_column(String(16), default="created")
    title: Mapped[str] = mapped_column(String(255), default="Untitled session")
    full_transcript: Mapped[str] = mapped_column(Text, default="")
    summary: Mapped[str] = mapped_column(Text, default="")

    # e.g. {"device_ip": "192.168.1.15", "duration_seconds": 42}
    session_metadata: Mapped[dict] = mapped_column(JSON, default=dict)

    user: Mapped["User"] = relationship(back_populates="sessions")
