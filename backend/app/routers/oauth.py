"""Google OAuth: social login + Gmail-send authorization.

Flow:
  GET /api/auth/google/login     -> 302 to Google's consent screen
  GET /api/auth/google/callback  -> exchange code, find-or-create user,
                                    store Gmail refresh token, mint our JWT,
                                    redirect to the frontend with the token.
"""

import logging
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, HTTPException, status
from fastapi.responses import RedirectResponse

from ..config import settings
from ..database import SessionLocal
from ..models import User
from ..security import (
    create_access_token,
    create_state_token,
    verify_state_token,
)

logger = logging.getLogger("kscribe.oauth")
router = APIRouter(prefix="/api/auth/google", tags=["auth"])

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo"


def _configured() -> bool:
    return bool(settings.google_client_id and settings.google_client_secret)


@router.get("/login")
def google_login() -> RedirectResponse:
    if not _configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google OAuth is not configured on the server",
        )
    params = {
        "client_id": settings.google_client_id,
        "redirect_uri": settings.google_redirect_uri,
        "response_type": "code",
        "scope": settings.google_scopes,
        "access_type": "offline",  # request a refresh token
        "prompt": "consent",  # ensure refresh_token is returned each time
        "state": create_state_token(),
    }
    return RedirectResponse(f"{GOOGLE_AUTH_URL}?{urlencode(params)}")


def _redirect_to_frontend(**params: str) -> RedirectResponse:
    return RedirectResponse(f"{settings.frontend_url}/auth/callback?{urlencode(params)}")


@router.get("/callback")
async def google_callback(
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
) -> RedirectResponse:
    if error:
        return _redirect_to_frontend(error=error)
    if not code or not state or not verify_state_token(state):
        return _redirect_to_frontend(error="invalid_oauth_state")

    async with httpx.AsyncClient(timeout=15.0) as client:
        token_res = await client.post(
            GOOGLE_TOKEN_URL,
            data={
                "code": code,
                "client_id": settings.google_client_id,
                "client_secret": settings.google_client_secret,
                "redirect_uri": settings.google_redirect_uri,
                "grant_type": "authorization_code",
            },
        )
        if token_res.status_code != 200:
            logger.warning("Token exchange failed: %s", token_res.text)
            return _redirect_to_frontend(error="token_exchange_failed")
        tokens = token_res.json()

        userinfo_res = await client.get(
            GOOGLE_USERINFO_URL,
            headers={"Authorization": f"Bearer {tokens['access_token']}"},
        )
        if userinfo_res.status_code != 200:
            return _redirect_to_frontend(error="userinfo_failed")
        info = userinfo_res.json()

    email = info.get("email")
    if not email:
        return _redirect_to_frontend(error="no_email")
    refresh_token = tokens.get("refresh_token")  # absent on re-consent w/o prompt

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if user is None:
            # Fall back to matching an existing username (e.g. a password account
            # created with the same handle) before creating a new one.
            user = db.query(User).filter(User.username == email).first()
        if user is None:
            user = User(username=email, email=email, integrations={})
            db.add(user)

        user.email = email
        if refresh_token:
            user.google_refresh_token = refresh_token
        db.commit()
        db.refresh(user)

        jwt_token = create_access_token(user.user_id)
        return _redirect_to_frontend(token=jwt_token, username=user.username)
    finally:
        db.close()
