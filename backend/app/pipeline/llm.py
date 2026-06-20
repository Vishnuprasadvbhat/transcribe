"""Transcript summarization via the Anthropic Claude API."""

import logging

from anthropic import AsyncAnthropic

from ..config import settings

logger = logging.getLogger("kscribe.llm")

_client: AsyncAnthropic | None = None

SYSTEM_PROMPT = (
    "You are a meeting and conversation summarizer. Given a raw speech-to-text "
    "transcript, produce a clear, well-structured Markdown summary. Lead with a "
    "one-line TL;DR, then a short overview, key discussion points as bullets, "
    "decisions made, and any action items (with an owner if one is mentioned). "
    "Omit sections that have no content. Do not invent details that are not in "
    "the transcript."
)


def is_configured() -> bool:
    return bool(settings.anthropic_api_key)


def _get_client() -> AsyncAnthropic:
    global _client
    if _client is None:
        _client = AsyncAnthropic(api_key=settings.anthropic_api_key)
    return _client


async def summarize(transcript: str) -> str:
    """Summarize a transcript to Markdown. Returns '' if not configured/empty."""
    if not is_configured() or not transcript.strip():
        return ""

    client = _get_client()
    message = await client.messages.create(
        model=settings.anthropic_model,
        max_tokens=settings.summary_max_tokens,
        thinking={"type": "adaptive"},
        system=SYSTEM_PROMPT,
        messages=[
            {
                "role": "user",
                "content": (
                    "Summarize the following transcript:\n\n<transcript>\n"
                    f"{transcript}\n</transcript>"
                ),
            }
        ],
    )

    # Skip thinking blocks; concatenate the text output.
    return "".join(
        block.text for block in message.content if block.type == "text"
    ).strip()
