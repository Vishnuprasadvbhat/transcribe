"""Pydantic request/response schemas (the API contract)."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


# --- Auth ---
class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=64)
    password: str = Field(min_length=6, max_length=128)


class UserLogin(BaseModel):
    username: str
    password: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


# --- Integrations ---
class Integrations(BaseModel):
    slack_webhook: str | None = None
    email_target: EmailStr | None = None


class UserPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: str
    username: str
    email: str | None = None
    created_at: datetime
    integrations: dict = {}


# --- Sessions ---
class SessionCreate(BaseModel):
    title: str | None = None


class SessionSummary(BaseModel):
    """Lightweight session view for list/history endpoints."""

    model_config = ConfigDict(from_attributes=True)

    session_id: str
    created_at: datetime
    status: str
    title: str


class SessionDetail(SessionSummary):
    full_transcript: str
    summary: str
    session_metadata: dict = {}


class DispatchRequest(BaseModel):
    targets: list[str] = Field(default_factory=lambda: ["slack"])
