"use client";

import { useEffect, useRef } from "react";
import { Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatClock } from "@/lib/format";

export function RecordingView({
  transcript,
  elapsedMs,
  onStop,
}: {
  transcript: string[];
  elapsedMs: number;
  onStop: () => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [transcript]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 p-4 sm:p-6">
      {/* Status header */}
      <div className="flex items-center gap-3 border-2 border-border bg-card px-4 py-3 shadow-brutal">
        <span className="relative flex h-3.5 w-3.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-secondary opacity-75" />
          <span className="relative inline-flex h-3.5 w-3.5 rounded-full bg-secondary" />
        </span>
        <span className="text-sm font-bold uppercase tracking-widest">Live</span>
        <span className="ml-auto text-lg font-bold tabular-nums">
          {formatClock(elapsedMs)}
        </span>
      </div>

      {/* Split view */}
      <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="flex min-h-[16rem] flex-col">
          <CardHeader>
            <CardTitle>Live transcript</CardTitle>
          </CardHeader>
          <ScrollArea className="flex-1">
            <div ref={scrollRef} className="h-full max-h-[50vh] overflow-y-auto p-4">
              {transcript.length === 0 ? (
                <p className="text-sm text-muted">Listening…</p>
              ) : (
                <p className="text-sm leading-relaxed whitespace-pre-wrap">
                  {transcript.join(" ")}{" "}
                  <span className="animate-pulse text-muted">▍</span>
                </p>
              )}
            </div>
          </ScrollArea>
        </Card>

        <Card className="hidden min-h-[16rem] flex-col lg:flex">
          <CardHeader>
            <CardTitle>Summary</CardTitle>
          </CardHeader>
          <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
            <p className="text-sm text-muted">
              Summary appears here once you stop the recording.
            </p>
            <span className="text-xs uppercase tracking-widest text-muted">
              ⏳ waiting
            </span>
          </div>
        </Card>
      </div>

      {/* Stop button */}
      <div className="sticky bottom-4 flex justify-center">
        <Button
          variant="danger"
          size="lg"
          onClick={onStop}
          className="w-full max-w-sm"
        >
          <Square className="h-5 w-5 fill-current" />
          Stop recording
        </Button>
      </div>
    </div>
  );
}
