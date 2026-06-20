"""Lightweight energy-based Voice Activity Detection / segmenter.

Feeds on raw 16-bit PCM and yields complete speech segments. A segment is
closed after a natural pause (trailing silence) or when it reaches a maximum
length, matching the "safe chunk" strategy in the architecture doc. This keeps
the ASR engine off silence and gives it well-bounded chunks to transcribe.
"""

import numpy as np

from ..config import settings


class VADSegmenter:
    def __init__(
        self,
        rms_threshold: float = 350.0,
        frame_ms: int = 30,
        silence_hangover_ms: int = 700,
        min_segment_ms: int = 300,
        max_segment_ms: int = 20000,
    ) -> None:
        self.sample_rate = settings.sample_rate
        self.rms_threshold = rms_threshold
        self.frame_samples = int(self.sample_rate * frame_ms / 1000)
        self.silence_hangover_frames = max(1, silence_hangover_ms // frame_ms)
        self.min_segment_samples = int(self.sample_rate * min_segment_ms / 1000)
        self.max_segment_samples = int(self.sample_rate * max_segment_ms / 1000)

        self._tail = np.empty(0, dtype=np.int16)
        self._segment: list[np.ndarray] = []
        self._segment_len = 0
        self._in_speech = False
        self._silence_run = 0

    def feed(self, pcm: bytes) -> list[bytes]:
        """Process a chunk of PCM, returning any segments that just completed."""
        samples = np.frombuffer(pcm, dtype=np.int16)
        if self._tail.size:
            samples = np.concatenate([self._tail, samples])

        completed: list[bytes] = []
        n_frames = samples.size // self.frame_samples
        for i in range(n_frames):
            frame = samples[i * self.frame_samples : (i + 1) * self.frame_samples]
            if (segment := self._process_frame(frame)) is not None:
                completed.append(segment)

        self._tail = samples[n_frames * self.frame_samples :].copy()
        return completed

    def _process_frame(self, frame: np.ndarray) -> bytes | None:
        rms = float(np.sqrt(np.mean(frame.astype(np.float64) ** 2)))
        is_speech = rms >= self.rms_threshold

        if is_speech:
            self._in_speech = True
            self._silence_run = 0
        elif self._in_speech:
            self._silence_run += 1

        if self._in_speech:
            self._segment.append(frame)
            self._segment_len += frame.size

            ended = self._silence_run >= self.silence_hangover_frames
            too_long = self._segment_len >= self.max_segment_samples
            if ended or too_long:
                return self._close_segment()
        return None

    def _close_segment(self) -> bytes | None:
        segment = np.concatenate(self._segment) if self._segment else np.empty(0, np.int16)
        self._segment = []
        length = self._segment_len
        self._segment_len = 0
        self._in_speech = False
        self._silence_run = 0
        if length < self.min_segment_samples:
            return None
        return segment.tobytes()

    def flush(self) -> bytes | None:
        """Close any open segment at end-of-stream."""
        if self._tail.size:
            self._segment.append(self._tail)
            self._segment_len += self._tail.size
            self._tail = np.empty(0, dtype=np.int16)
        if self._segment_len == 0:
            return None
        return self._close_segment()
