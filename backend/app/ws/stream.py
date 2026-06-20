"""Real-time audio streaming WebSocket endpoint.

Authenticates via JWT, buffers raw PCM (persisted as WAV), runs it through a
VAD segmenter, and transcribes completed speech segments with faster-whisper in
a background worker so receiving never blocks on inference. Live transcript
chunks are streamed back to the client; the full transcript is stored on stop.
Phase 3 plugs LLM summarization into ``_finalize``.

Wire protocol
-------------
- Connect: ``ws://<host>/ws/stream/{session_id}?token=<jwt>``
- Client -> server: binary frames of raw 16-bit PCM, mono, 16 kHz.
- Client -> server: text frame ``{"action": "stop_session"}`` to finish.
- Server -> client: JSON status messages (``ready``, ``transcript``,
  ``processing``, ``saved``, ``summary``, ``done``, ``error``).
"""

import asyncio
import json
import logging

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from starlette.websockets import WebSocketState

from ..database import SessionLocal
from ..models import Session as SessionModel
from ..models import User
from ..pipeline import asr, llm
from ..pipeline.vad import VADSegmenter
from ..security import decode_access_token
from .recorder import SessionRecorder

logger = logging.getLogger("kscribe.ws")
router = APIRouter()

WS_POLICY_VIOLATION = 1008
_STOP = object()  # sentinel pushed to the ASR queue at end-of-stream


async def _send(ws: WebSocket, **payload) -> None:
    if ws.client_state == WebSocketState.CONNECTED:
        await ws.send_text(json.dumps(payload))


@router.websocket("/ws/stream/{session_id}")
async def stream(websocket: WebSocket, session_id: str) -> None:
    token = websocket.query_params.get("token")
    user_id = decode_access_token(token) if token else None

    # Authenticate and authorize before accepting — protects the GPU from
    # unauthorized processing requests.
    db = SessionLocal()
    try:
        user = db.get(User, user_id) if user_id else None
        session = db.get(SessionModel, session_id)
        if user is None:
            await websocket.close(code=WS_POLICY_VIOLATION, reason="Unauthorized")
            return
        if session is None or session.user_id != user.user_id:
            await websocket.close(code=WS_POLICY_VIOLATION, reason="Forbidden")
            return

        await websocket.accept()
        session.status = "recording"
        db.commit()
        await _send(websocket, type="ready", session_id=session_id)

        recorder = SessionRecorder(session_id)
        vad = VADSegmenter()
        transcript_parts: list[str] = []
        queue: asyncio.Queue = asyncio.Queue()
        worker = asyncio.create_task(
            _asr_worker(websocket, queue, transcript_parts)
        )

        await _receive_loop(websocket, recorder, vad, queue)

        # Flush any trailing speech, then drain the worker.
        if (segment := vad.flush()) is not None:
            await queue.put(segment)
        await queue.put(_STOP)
        await worker

        await _finalize(websocket, db, session, recorder, transcript_parts)

    except WebSocketDisconnect:
        logger.info("Client disconnected from session %s", session_id)
        session = db.get(SessionModel, session_id)
        if session is not None and session.status == "recording":
            session.status = "failed"
            db.commit()
    except Exception:  # noqa: BLE001
        logger.exception("Unexpected error in session %s", session_id)
        await _send(websocket, type="error", message="Internal server error")
    finally:
        db.close()


async def _receive_loop(
    websocket: WebSocket,
    recorder: SessionRecorder,
    vad: VADSegmenter,
    queue: asyncio.Queue,
) -> None:
    """Pump frames until the client sends stop_session or disconnects."""
    while True:
        message = await websocket.receive()

        if message.get("type") == "websocket.disconnect":
            raise WebSocketDisconnect(message.get("code", 1000))

        if (data := message.get("bytes")) is not None:
            recorder.add(data)
            for segment in vad.feed(data):
                await queue.put(segment)
            continue

        if (text := message.get("text")) is not None:
            try:
                action = json.loads(text).get("action")
            except json.JSONDecodeError:
                continue
            if action == "stop_session":
                return


async def _asr_worker(
    websocket: WebSocket,
    queue: asyncio.Queue,
    transcript_parts: list[str],
) -> None:
    """Transcribe queued speech segments off the event loop and stream results."""
    while True:
        segment = await queue.get()
        if segment is _STOP:
            return
        try:
            text = await asyncio.to_thread(asr.transcribe_pcm, segment)
        except Exception:  # noqa: BLE001
            logger.exception("ASR failed on a segment")
            continue
        if text:
            transcript_parts.append(text)
            await _send(websocket, type="transcript", text=text, final=True)


async def _finalize(
    websocket: WebSocket,
    db,
    session: SessionModel,
    recorder: SessionRecorder,
    transcript_parts: list[str],
) -> None:
    """Persist audio + transcript and (Phase 3) trigger summarization."""
    await _send(websocket, type="processing")
    full_transcript = " ".join(transcript_parts).strip()
    session.status = "processing"
    session.full_transcript = full_transcript
    session.session_metadata = {
        **(session.session_metadata or {}),
        "duration_seconds": round(recorder.duration_seconds, 2),
        "audio_bytes": recorder.total_bytes,
    }
    db.commit()

    path = recorder.save_wav()
    await _send(
        websocket,
        type="saved",
        path=str(path) if path else None,
        bytes=recorder.total_bytes,
        duration_seconds=round(recorder.duration_seconds, 2),
    )

    # Summarize the transcript with Claude (skipped gracefully if no API key).
    summary = ""
    if full_transcript:
        try:
            summary = await llm.summarize(full_transcript)
        except Exception:  # noqa: BLE001
            logger.exception("Summarization failed for session %s", session.session_id)
    if summary:
        session.summary = summary
        db.commit()
        await _send(websocket, type="summary", markdown=summary)

    session.status = "completed"
    db.commit()
    await _send(websocket, type="done", session_id=session.session_id)
