"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Mic, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import type { SessionSummary } from "@/lib/types";

export default function DashboardPage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<SessionSummary[] | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    api
      .listSessions({ limit: 5 })
      .then(setSessions)
      .catch(() => setSessions([]));
  }, []);

  async function startRecording() {
    setStarting(true);
    try {
      const session = await api.createSession();
      router.push(`/session/${session.session_id}`);
    } catch {
      setStarting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl flex-1 p-4 sm:p-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Hero record card */}
        <Card className="md:col-span-2 shadow-brutal-lg">
          <CardContent className="flex flex-col items-center justify-center gap-6 py-16 text-center">
            <div className="flex h-24 w-24 items-center justify-center border-2 border-border bg-primary shadow-brutal">
              <Mic className="h-12 w-12 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">Start a new recording</h1>
              <p className="mt-1 text-sm text-muted">
                Capture, transcribe & summarize a session live.
              </p>
            </div>
            <Button
              variant="primary"
              size="lg"
              onClick={startRecording}
              disabled={starting}
              className="w-full max-w-xs"
            >
              {starting ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <>
                  <span className="mr-1 inline-block h-3 w-3 rounded-full bg-secondary" />
                  Record
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Recent sessions */}
        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle>Recent sessions</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-2 p-3">
            <RecentList sessions={sessions} />
          </CardContent>
          <Link
            href="/history"
            className="border-t-2 border-border px-4 py-3 text-sm font-bold uppercase tracking-wide hover:bg-primary hover:text-primary-foreground"
          >
            View all history →
          </Link>
        </Card>
      </div>

      {/* Mobile floating record button */}
      <button
        onClick={startRecording}
        aria-label="Record"
        className="press fixed bottom-6 right-6 z-30 flex h-16 w-16 items-center justify-center border-2 border-border bg-secondary text-white shadow-brutal-lg sm:hidden"
      >
        {starting ? <Loader2 className="h-6 w-6 animate-spin" /> : <Plus className="h-7 w-7" />}
      </button>
    </div>
  );
}

function RecentList({ sessions }: { sessions: SessionSummary[] | null }) {
  if (sessions === null) {
    return (
      <>
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </>
    );
  }
  if (sessions.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-1 py-8 text-center">
        <p className="text-sm font-bold uppercase tracking-wide">No recordings yet</p>
        <p className="text-sm text-muted">Hit Record to start your first session.</p>
      </div>
    );
  }
  return (
    <>
      {sessions.map((s) => (
        <Link
          key={s.session_id}
          href={`/session/${s.session_id}`}
          className="press flex items-center justify-between gap-2 border-2 border-border bg-background px-3 py-2 text-sm hover:shadow-brutal-sm"
        >
          <span className="truncate font-semibold">{s.title}</span>
          <span className="shrink-0 text-xs text-muted">{timeAgo(s.created_at)}</span>
        </Link>
      ))}
    </>
  );
}
