"""End-to-end test client for the kscribe streaming pipeline.

Registers/logs in a user, creates a session, opens the WebSocket, streams audio
(synthetic tone by default, or live mic with --mic), then stops and prints the
server's responses.

Usage:
    uv run python scripts/stream_test.py
    uv run python scripts/stream_test.py --mic --seconds 5
"""

import argparse
import asyncio
import json
import math
import struct
import sys

import httpx
import websockets

API = "http://127.0.0.1:8000"
WS = "ws://127.0.0.1:8000"
SAMPLE_RATE = 16000
CHUNK_SAMPLES = 1600  # 100 ms of audio per frame


def get_token(username: str, password: str) -> str:
    with httpx.Client(base_url=API, timeout=10.0) as client:
        resp = client.post(
            "/api/auth/register", json={"username": username, "password": password}
        )
        if resp.status_code == 409:
            resp = client.post(
                "/api/auth/login", json={"username": username, "password": password}
            )
        resp.raise_for_status()
        return resp.json()["access_token"]


def create_session(token: str) -> str:
    with httpx.Client(base_url=API, timeout=10.0) as client:
        resp = client.post(
            "/api/sessions",
            json={"title": "Stream test"},
            headers={"Authorization": f"Bearer {token}"},
        )
        resp.raise_for_status()
        return resp.json()["session_id"]


def synth_frames(seconds: float):
    """Yield 100 ms PCM frames of a 440 Hz sine wave."""
    total = int(SAMPLE_RATE * seconds)
    produced = 0
    phase = 0
    while produced < total:
        n = min(CHUNK_SAMPLES, total - produced)
        samples = []
        for _ in range(n):
            value = int(0.3 * 32767 * math.sin(2 * math.pi * 440 * phase / SAMPLE_RATE))
            samples.append(value)
            phase += 1
        produced += n
        yield struct.pack(f"<{n}h", *samples)


def wav_frames(path: str):
    """Yield 100 ms PCM frames read from a 16 kHz mono 16-bit WAV file."""
    import wave

    with wave.open(path, "rb") as wav:
        assert wav.getframerate() == SAMPLE_RATE, "WAV must be 16 kHz"
        assert wav.getnchannels() == 1, "WAV must be mono"
        assert wav.getsampwidth() == 2, "WAV must be 16-bit"
        while frame := wav.readframes(CHUNK_SAMPLES):
            yield frame


def mic_frames(seconds: float):
    """Yield 100 ms PCM frames captured from the default microphone."""
    import pyaudio

    pa = pyaudio.PyAudio()
    stream = pa.open(
        format=pyaudio.paInt16,
        channels=1,
        rate=SAMPLE_RATE,
        input=True,
        frames_per_buffer=CHUNK_SAMPLES,
    )
    try:
        for _ in range(int(seconds * SAMPLE_RATE / CHUNK_SAMPLES)):
            yield stream.read(CHUNK_SAMPLES, exception_on_overflow=False)
    finally:
        stream.stop_stream()
        stream.close()
        pa.terminate()


async def run(args: argparse.Namespace) -> None:
    token = get_token(args.username, args.password)
    session_id = create_session(token)
    print(f"session_id = {session_id}")

    url = f"{WS}/ws/stream/{session_id}?token={token}"
    if args.wav:
        def frames(_seconds):
            return wav_frames(args.wav)
    elif args.mic:
        frames = mic_frames
    else:
        frames = synth_frames

    async with websockets.connect(url, max_size=None) as ws:
        done = asyncio.Event()

        async def reader():
            async for message in ws:
                print("<<", message)
                try:
                    if json.loads(message).get("type") == "done":
                        done.set()
                except (json.JSONDecodeError, AttributeError):
                    pass

        reader_task = asyncio.create_task(reader())

        source = args.wav or ("mic" if args.mic else "synthetic")
        print(f"Streaming audio from {source}...")
        for frame in frames(args.seconds):
            await ws.send(frame)
            await asyncio.sleep(0.1)  # pace ~real time

        await ws.send(json.dumps({"action": "stop_session"}))
        try:
            await asyncio.wait_for(done.wait(), timeout=120)
        except asyncio.TimeoutError:
            print("(timed out waiting for done)")
        reader_task.cancel()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--username", default="tester")
    parser.add_argument("--password", default="testpass")
    parser.add_argument("--seconds", type=float, default=3.0)
    parser.add_argument("--mic", action="store_true", help="stream live microphone")
    parser.add_argument("--wav", help="stream a 16 kHz mono 16-bit WAV file")
    args = parser.parse_args()
    try:
        asyncio.run(run(args))
    except httpx.HTTPError as exc:
        print(f"HTTP error (is the server running?): {exc}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
