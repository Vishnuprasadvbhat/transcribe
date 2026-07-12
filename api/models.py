from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, ForeignKey, Table, Text, JSON, DateTime
from sqlalchemy.orm import Relationship, mapped_column, Mapped
from .database import Base  
from uuid import uuid4
from zoneinfo import ZoneInfo

def _uuid():
  return str(uuid4())

def  _now():
  utc = datetime.now(timezone.utc)
  jst= utc.astimezone(ZoneInfo('Asia/Tokyo'))
  return jst


class Sessions(Base):
  __tablename__ = "sessions"

  session_id = Mapped[str] = mapped_column(String(36), primary_keys=True, default=_uuid)
  session_title : Mapped[str] =mapped_column(String(128), default="Untitled")
  user_id : Mapped[str] = mapped_column(ForeignKey("users.user_id"), index=True)
  status : Mapped[str]  = mapped_column(String(16), default="created")
  created_at : Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
  transcript : Mapped[str] = mapped_column(Text, default='')
  summary : Mapped[str] = mapped_column(Text, default='')
  session_info : Mapped[dict] = mapped_column(JSON, default=dict)
  user = Mapped['user'] = Relationship(back_populates="sessions")

class User(Base):

  __tablename__ = "users"

  id : Mapped[int] = mapped_column(primary_key = True, default=_uuid)
  username : Mapped[str] = mapped_column(String(30), unique=True, index=True)
  hashed_pass : Mapped[str] = mapped_column(String(255))
  email_id : Mapped[str] = mapped_column(String(255))

  session_id : Mapped[list['Session']] = Relationship(
    back_populates='users',
    cascade="all, delete-orphan",
  )
  token : Mapped[str] = mapped_column(Text, default=None)
  refresh_token : Mapped[str] = mapped_column(Text, default=None )
  expiry_at : Mapped[int] = mapped_column(Integer)
  created_at : Mapped[datetime] = mapped_column(DateTime(timezone=True), default= _now)
  integrations : Mapped[dict] = mapped_column(JSON, default=dict)





