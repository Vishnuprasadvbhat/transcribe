"""FastAPI application entrypoint."""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .database import init_db
from .routers import auth, oauth, sessions, users
from .ws import stream

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="kscribe API",
    description="Local real-time transcription & summarization network app",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    # Auth is via the Authorization header (not cookies), so credentials aren't
    # needed — this keeps the "*" origin valid for LAN clients.
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(oauth.router)
app.include_router(users.router)
app.include_router(sessions.router)
app.include_router(stream.router)


@app.get("/api/health", tags=["meta"])
def health() -> dict:
    return {"status": "ok"}
