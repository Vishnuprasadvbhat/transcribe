// Mirrors the backend Pydantic schemas (backend/app/schemas.py).

export type SessionStatus =
  | "created"
  | "recording"
  | "processing"
  | "completed"
  | "failed";

export interface Token {
  access_token: string;
  token_type: string;
}

export interface Integrations {
  slack_webhook?: string | null;
  email_target?: string | null;
}

export interface UserPublic {
  user_id: string;
  username: string;
  created_at: string;
  integrations: Integrations;
}

export interface SessionSummary {
  session_id: string;
  created_at: string;
  status: SessionStatus;
  title: string;
}

export interface SessionDetail extends SessionSummary {
  full_transcript: string;
  summary: string;
  session_metadata: {
    duration_seconds?: number;
    audio_bytes?: number;
    device_ip?: string;
  };
}

// Server -> client WebSocket messages.
export type WsMessage =
  | { type: "ready"; session_id: string }
  | { type: "transcript"; text: string; final: boolean }
  | { type: "processing" }
  | { type: "saved"; path: string | null; bytes: number; duration_seconds: number }
  | { type: "summary"; markdown: string }
  | { type: "done"; session_id: string }
  | { type: "error"; message: string };
