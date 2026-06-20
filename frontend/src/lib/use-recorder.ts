"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { WS_BASE } from "./config";
import { getToken } from "@/store/auth";
import { AudioCapture } from "./audio";
import type { WsMessage } from "./types";

export type RecorderPhase =
  | "idle"
  | "permission" // asking for mic
  | "denied" // mic blocked
  | "connecting" // opening websocket
  | "recording"
  | "processing" // stopped, awaiting transcript/summary
  | "completed"
  | "error";

interface RecorderState {
  phase: RecorderPhase;
  transcript: string[];
  summary: string;
  error: string | null;
  elapsedMs: number;
}

export function useRecorder(sessionId: string) {
  const [state, setState] = useState<RecorderState>({
    phase: "idle",
    transcript: [],
    summary: "",
    error: null,
    elapsedMs: 0,
  });

  const wsRef = useRef<WebSocket | null>(null);
  const captureRef = useRef<AudioCapture | null>(null);
  const startedAt = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const patch = (p: Partial<RecorderState>) => setState((s) => ({ ...s, ...p }));

  const cleanup = useCallback(async () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    await captureRef.current?.stop().catch(() => {});
    captureRef.current = null;
  }, []);

  const start = useCallback(async () => {
    patch({ phase: "permission", error: null });

    // 1. Microphone permission + capture.
    const capture = new AudioCapture();
    captureRef.current = capture;
    try {
      await capture.start((pcm) => {
        const ws = wsRef.current;
        if (ws && ws.readyState === WebSocket.OPEN) ws.send(pcm);
      });
    } catch {
      await cleanup();
      patch({ phase: "denied" });
      return;
    }

    // 2. Open the websocket.
    patch({ phase: "connecting" });
    const ws = new WebSocket(
      `${WS_BASE}/ws/stream/${sessionId}?token=${getToken() ?? ""}`
    );
    ws.binaryType = "arraybuffer";
    wsRef.current = ws;

    ws.onmessage = (e) => {
      let msg: WsMessage;
      try {
        msg = JSON.parse(e.data);
      } catch {
        return;
      }
      switch (msg.type) {
        case "ready":
          startedAt.current = Date.now();
          timerRef.current = setInterval(
            () => patch({ elapsedMs: Date.now() - startedAt.current }),
            250
          );
          patch({ phase: "recording" });
          break;
        case "transcript":
          setState((s) => ({ ...s, transcript: [...s.transcript, msg.text] }));
          break;
        case "processing":
          patch({ phase: "processing" });
          break;
        case "summary":
          patch({ summary: msg.markdown });
          break;
        case "done":
          cleanup();
          patch({ phase: "completed" });
          break;
        case "error":
          cleanup();
          patch({ phase: "error", error: msg.message });
          break;
      }
    };

    ws.onerror = () => patch({ phase: "error", error: "Connection error" });
    ws.onclose = () => {
      setState((s) =>
        s.phase === "recording" || s.phase === "connecting"
          ? { ...s, phase: "error", error: "Connection lost" }
          : s
      );
    };
  }, [sessionId, cleanup]);

  const stop = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ action: "stop_session" }));
    }
    patch({ phase: "processing" });
    captureRef.current?.stop().catch(() => {});
  }, []);

  useEffect(() => {
    return () => {
      wsRef.current?.close();
      cleanup();
    };
  }, [cleanup]);

  return { ...state, start, stop };
}
