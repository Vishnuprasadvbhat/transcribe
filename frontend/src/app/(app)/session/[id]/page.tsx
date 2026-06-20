"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { CompletedView } from "@/components/session/completed-view";
import { RecordingView } from "@/components/session/recording-view";
import {
  Connecting,
  ErrorState,
  PermissionDenied,
  PermissionPending,
  ProcessingSkeleton,
} from "@/components/session/session-states";
import { useRecorder } from "@/lib/use-recorder";
import { api } from "@/lib/api";
import type { SessionDetail } from "@/lib/types";

export default function SessionPage() {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const recorder = useRecorder(id);
  const started = useRef(false);

  useEffect(() => {
    api
      .getSession(id)
      .then(setDetail)
      .catch(() => setDetail(null))
      .finally(() => setLoading(false));
  }, [id]);

  // Auto-start a live recording for fresh sessions.
  const isLive = detail?.status === "created" || detail?.status === "recording";
  useEffect(() => {
    if (!loading && isLive && !started.current) {
      started.current = true;
      recorder.start();
    }
  }, [loading, isLive, recorder]);

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  // Live recording flow (recorder drives the UI).
  if (isLive) {
    switch (recorder.phase) {
      case "permission":
        return <PermissionPending />;
      case "denied":
        return (
          <PermissionDenied
            onRetry={() => {
              started.current = true;
              recorder.start();
            }}
          />
        );
      case "connecting":
        return <Connecting />;
      case "recording":
        return (
          <RecordingView
            transcript={recorder.transcript}
            elapsedMs={recorder.elapsedMs}
            onStop={recorder.stop}
          />
        );
      case "processing":
        return <ProcessingSkeleton />;
      case "error":
        return (
          <ErrorState
            message={recorder.error}
            onRetry={() => {
              started.current = true;
              recorder.start();
            }}
          />
        );
      case "completed":
        return (
          <CompletedView
            sessionId={id}
            title={detail?.title ?? "Session"}
            dateIso={detail?.created_at ?? new Date().toISOString()}
            durationSeconds={Math.round(recorder.elapsedMs / 1000)}
            status="completed"
            transcript={recorder.transcript.join(" ")}
            summary={recorder.summary}
          />
        );
      default:
        return <Connecting />;
    }
  }

  // Review an existing (completed/failed/processing) session.
  if (!detail) {
    return (
      <ErrorState message="Session not found." onRetry={() => location.reload()} />
    );
  }
  return (
    <CompletedView
      sessionId={id}
      title={detail.title}
      dateIso={detail.created_at}
      durationSeconds={detail.session_metadata?.duration_seconds}
      status={detail.status}
      transcript={detail.full_transcript}
      summary={detail.summary}
    />
  );
}
