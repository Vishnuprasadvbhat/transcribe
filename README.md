# kscribe

Local, LAN-based **real-time transcription & summarization** app. The browser
streams microphone audio over a WebSocket to a FastAPI backend, which buffers
it, gates it through voice-activity detection, transcribes it live with a local
Whisper model, and — on stop — summarizes the session with Claude and can push
the summary to integrations (e.g. Slack).

## Status

The **backend pipeline is implemented and verified end-to-end** (all phases from
the architecture blueprint):

| Phase | Scope | State |
|-------|-------|-------|
| 1 | WebSocket "dumb pipe": JWT auth → buffer PCM → save WAV | ✅ |
| 2 | Energy VAD segmenter + faster-whisper ASR, live transcript | ✅ |
| 3 | Claude summarization on stop + webhook dispatch endpoint | ✅ |
| 4 | Next.js + Tailwind frontend (neo-brutalism, all 6 screens, live WS + mic) | ✅ |
| — | Dockerization / GPU passthrough | ⬜ next |

## Architecture

```
Browser mic ──(WS: 16kHz mono PCM)──► FastAPI /ws/stream/{id}
                                          │
                          buffer ─► VAD segmenter ─► faster-whisper (ASR)
                                          │                  │
                                          │        live transcript ──► client
                                          ▼
                              on stop: full transcript ─► Claude ─► summary
                                          │                            │
                                          ▼                     push to Slack
                                    SQLite (sessions)          (manual dispatch)
```

- **ASR:** [faster-whisper](https://github.com/SYSTRAN/faster-whisper) (local, CPU or NVIDIA GPU).
- **LLM:** Anthropic Claude (`claude-opus-4-8` by default).
- **Audio wire format:** raw 16-bit PCM, mono, 16 kHz (an AudioWorklet on the
  frontend should emit this; avoids server-side transcoding).

## Backend layout

```
backend/app/
  main.py            FastAPI app + router wiring
  config.py          env-driven settings
  database.py        SQLAlchemy engine/session
  models.py          User, Session ORM models
  schemas.py         Pydantic request/response contracts
  security.py        bcrypt + JWT
  deps.py            auth dependencies
  routers/           auth, users, sessions (REST)
  ws/                stream.py (WebSocket), recorder.py (WAV)
  pipeline/          vad.py, asr.py, llm.py, webhooks.py
```

## Running

Requires [uv](https://docs.astral.sh/uv/) and Python 3.12+. faster-whisper
downloads its model on first transcription.

```bash
uv sync
cp .env.example .env        # set SECRET_KEY (and ANTHROPIC_API_KEY for summaries)
uv run uvicorn backend.app.main:app --reload
```

API docs (Swagger): http://127.0.0.1:8000/docs

### REST API

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/api/auth/register` | Create user, returns JWT |
| POST | `/api/auth/login` | Authenticate, returns JWT |
| GET | `/api/users/me` | Current user |
| PUT | `/api/users/me/integrations` | Set Slack webhook / email target |
| POST | `/api/sessions` | Create a recording session |
| GET | `/api/sessions` | List sessions (history; `page`, `limit`, `search`) |
| GET | `/api/sessions/{id}` | Full session (transcript + summary) |
| POST | `/api/sessions/{id}/dispatch` | Push summary to integrations |

### WebSocket protocol

Connect to `ws://<host>:8000/ws/stream/{session_id}?token=<jwt>` after creating
a session. Then:

- **Client → server:** binary frames of raw 16-bit PCM (mono, 16 kHz).
- **Client → server:** text frame `{"action": "stop_session"}` to finish.
- **Server → client:** JSON messages — `ready`, `transcript` (live, with
  `final`), `processing`, `saved`, `summary` (Markdown), `done`, `error`.

## Testing the pipeline

`scripts/stream_test.py` exercises the whole flow without a frontend:

```bash
# Synthetic tone (proves the pipe + WAV save)
uv run python scripts/stream_test.py

# Real speech from a 16kHz mono WAV (proves ASR + summary)
uv run python scripts/stream_test.py --wav data/sample_speech.wav

# Live microphone
uv run python scripts/stream_test.py --mic --seconds 8
```

## Frontend

A Next.js (App Router) + Tailwind app in [frontend/](frontend/), styled with a
**neo-brutalism** design system (thick borders, hard offset shadows, IBM Plex
Mono, light/dark via system default + manual toggle). All six screens are wired
to the live backend, including real WebSocket streaming and **AudioWorklet**
microphone capture (emits 16 kHz mono PCM directly — no transcoding).

Screens: Login, Register, Dashboard (bento + record), Session (live recording
split-view + completed/read-only summary), History (table/cards + search),
Settings (profile + integrations + test).

```bash
cd frontend
npm install
npm run dev          # http://localhost:3000  (proxies to backend on :8000)
```

Override the backend location for LAN use with `NEXT_PUBLIC_API_BASE`
(e.g. `http://192.168.1.15:8000`). Run the backend first; mic capture requires
`https` or `localhost` (browser policy).

## Configuration

See [.env.example](.env.example). Notable settings: `WHISPER_MODEL`
(`base` default; use `medium`/`large-v3` with a GPU), `WHISPER_DEVICE`,
`ANTHROPIC_API_KEY` (blank = run without summaries), `DATABASE_URL`.
