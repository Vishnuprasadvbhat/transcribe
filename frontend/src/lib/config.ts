// Backend base URLs. Override via NEXT_PUBLIC_API_BASE for non-localhost LAN use.
export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE ?? "http://127.0.0.1:8000";

export const WS_BASE = API_BASE.replace(/^http/, "ws");

// Audio capture format — must match the backend pipeline (16 kHz mono PCM16).
export const SAMPLE_RATE = 16000;
