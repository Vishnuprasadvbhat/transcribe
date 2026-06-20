"""Buffers incoming raw PCM audio and persists it as a WAV file."""

import wave
from pathlib import Path

from ..config import RECORDINGS_DIR, settings


class SessionRecorder:
    """Accumulates raw 16-bit PCM frames for one session and writes a WAV.

    The browser AudioWorklet streams mono 16-bit little-endian PCM at
    ``settings.sample_rate``; we hold the bytes in memory (local LAN sessions
    are short) and flush to disk when the session stops.
    """

    def __init__(self, session_id: str) -> None:
        self.session_id = session_id
        self._frames: list[bytes] = []
        self._total_bytes = 0

    def add(self, pcm: bytes) -> None:
        self._frames.append(pcm)
        self._total_bytes += len(pcm)

    @property
    def total_bytes(self) -> int:
        return self._total_bytes

    @property
    def duration_seconds(self) -> float:
        bytes_per_second = (
            settings.sample_rate * settings.channels * settings.sample_width
        )
        return self._total_bytes / bytes_per_second if bytes_per_second else 0.0

    def save_wav(self) -> Path | None:
        if not settings.save_recordings or self._total_bytes == 0:
            return None

        path = RECORDINGS_DIR / f"{self.session_id}.wav"
        with wave.open(str(path), "wb") as wav:
            wav.setnchannels(settings.channels)
            wav.setsampwidth(settings.sample_width)
            wav.setframerate(settings.sample_rate)
            wav.writeframes(b"".join(self._frames))
        return path
