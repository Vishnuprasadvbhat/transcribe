"""Dispatch finished summaries to a user's external integrations."""

import asyncio
import base64
import logging
import smtplib
from email.message import EmailMessage
from typing import TYPE_CHECKING

import httpx

from ..config import settings

if TYPE_CHECKING:
    from ..models import User

logger = logging.getLogger("kscribe.webhooks")

GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GMAIL_SEND_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send"


async def _send_slack(webhook_url: str, title: str, summary: str) -> None:
    payload = {"text": f"*{title}*\n\n{summary}"}
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.post(webhook_url, json=payload)
    resp.raise_for_status()


def _build_message(from_addr: str, to_addr: str, title: str, summary: str) -> EmailMessage:
    msg = EmailMessage()
    msg["Subject"] = title
    msg["From"] = from_addr
    msg["To"] = to_addr
    msg.set_content(summary)
    return msg


def _send_smtp_sync(to_addr: str, title: str, summary: str) -> None:
    """Blocking SMTP send via a shared sender account — call via to_thread."""
    msg = _build_message(settings.smtp_from or settings.smtp_user, to_addr, title, summary)
    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as server:
        if settings.smtp_starttls:
            server.starttls()
        if settings.smtp_user:
            server.login(settings.smtp_user, settings.smtp_password)
        server.send_message(msg)


async def _send_gmail(
    refresh_token: str, from_addr: str, to_addr: str, title: str, summary: str
) -> None:
    """Send as the user via the Gmail API using their stored refresh token."""
    async with httpx.AsyncClient(timeout=15.0) as client:
        token_res = await client.post(
            GOOGLE_TOKEN_URL,
            data={
                "client_id": settings.google_client_id,
                "client_secret": settings.google_client_secret,
                "refresh_token": refresh_token,
                "grant_type": "refresh_token",
            },
        )
        token_res.raise_for_status()
        access_token = token_res.json()["access_token"]

        msg = _build_message(from_addr, to_addr, title, summary)
        raw = base64.urlsafe_b64encode(msg.as_bytes()).decode()
        send_res = await client.post(
            GMAIL_SEND_URL,
            headers={"Authorization": f"Bearer {access_token}"},
            json={"raw": raw},
        )
        send_res.raise_for_status()


async def _dispatch_email(user: "User", title: str, summary: str) -> str:
    to_addr = (user.integrations or {}).get("email_target")
    if not to_addr:
        return "skipped: no email_target configured"

    # Prefer sending as the user's own Gmail when they've granted access.
    if user.google_refresh_token and settings.google_client_id:
        await _send_gmail(
            user.google_refresh_token, user.email or to_addr, to_addr, title, summary
        )
        return "sent (gmail)"

    if settings.smtp_host:
        await asyncio.to_thread(_send_smtp_sync, to_addr, title, summary)
        return "sent (smtp)"

    return "skipped: no Gmail authorization or SMTP configured"


async def dispatch_summary(
    summary: str,
    title: str,
    user: "User",
    targets: list[str],
) -> dict[str, str]:
    """Send `summary` to each requested target. Returns per-target status."""
    results: dict[str, str] = {}
    integrations = user.integrations or {}

    for target in targets:
        try:
            if target == "slack":
                url = integrations.get("slack_webhook")
                if not url:
                    results[target] = "skipped: no slack_webhook configured"
                    continue
                await _send_slack(url, title, summary)
                results[target] = "sent"
            elif target == "email":
                results[target] = await _dispatch_email(user, title, summary)
            else:
                results[target] = f"unsupported target: {target}"
        except Exception as exc:  # noqa: BLE001 - surface per-target failures
            logger.warning("Dispatch to %s failed: %s", target, exc)
            results[target] = f"error: {exc}"

    return results
