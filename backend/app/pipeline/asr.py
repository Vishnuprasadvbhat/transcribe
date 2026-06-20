"""Speech-to-text via faster-whisper (local Whisper inference)."""

import logging
import threading

import numpy as np

from ..config import settings

logger = logging.getLogger("kscribe.asr")

_model = None
_model_lock = threading.Lock()


def _get_model():
    """Lazily load the Whisper model once and reuse it across sessions."""
    global _model
    if _model is None:
        with _model_lock:
            if _model is None:
                from faster_whisper import WhisperModel

                logger.info(
                    "Loading faster-whisper model=%s device=%s compute=%s",
                    settings.whisper_model,
                    settings.whisper_device,
                    settings.whisper_compute_type,
                )
                _model = WhisperModel(
                    settings.whisper_model,
                    device=settings.whisper_device,
                    compute_type=settings.whisper_compute_type,
                )
    return _model


def warm_up() -> None:
    """Force model load (call at startup so the first session isn't slow)."""
    _get_model()


def transcribe_pcm(pcm: bytes, language: str | None = None) -> str:
    """Transcribe a chunk of raw 16-bit PCM (mono, 16 kHz) to text.

    Blocking / CPU-bound — call via a threadpool from async code.
    """
    audio = np.frombuffer(pcm, dtype=np.int16).astype(np.float32) / 32768.0
    if audio.size == 0:
        return ""

    model = _get_model()
    segments, _info = model.transcribe(
        audio,
        language=language,
        beam_size=1,
        vad_filter=True,
    )
    return " ".join(seg.text.strip() for seg in segments).strip()
