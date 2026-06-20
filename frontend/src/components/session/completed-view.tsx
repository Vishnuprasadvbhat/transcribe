"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
import { ChevronDown, Copy, Hash, Mail, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { StatusBadge } from "@/components/status-badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api, ApiError } from "@/lib/api";
import { formatDate, formatDuration } from "@/lib/format";
import type { SessionStatus } from "@/lib/types";

const md = {
  h1: (p: React.ComponentProps<"h1">) => (
    <h1 className="mb-2 mt-4 text-lg font-bold uppercase tracking-wide" {...p} />
  ),
  h2: (p: React.ComponentProps<"h2">) => (
    <h2 className="mb-2 mt-4 text-base font-bold uppercase tracking-wide" {...p} />
  ),
  h3: (p: React.ComponentProps<"h3">) => (
    <h3 className="mb-1 mt-3 text-sm font-bold uppercase tracking-wide" {...p} />
  ),
  p: (p: React.ComponentProps<"p">) => <p className="mb-3 text-sm leading-relaxed" {...p} />,
  ul: (p: React.ComponentProps<"ul">) => <ul className="mb-3 ml-4 list-disc space-y-1 text-sm" {...p} />,
  ol: (p: React.ComponentProps<"ol">) => <ol className="mb-3 ml-4 list-decimal space-y-1 text-sm" {...p} />,
  li: (p: React.ComponentProps<"li">) => <li className="text-sm leading-relaxed" {...p} />,
  strong: (p: React.ComponentProps<"strong">) => <strong className="font-bold" {...p} />,
  code: (p: React.ComponentProps<"code">) => (
    <code className="border border-border bg-muted/20 px-1" {...p} />
  ),
};

export function CompletedView({
  sessionId,
  title,
  dateIso,
  durationSeconds,
  status,
  transcript,
  summary,
}: {
  sessionId: string;
  title: string;
  dateIso: string;
  durationSeconds?: number;
  status: SessionStatus;
  transcript: string;
  summary: string;
}) {
  const [dispatching, setDispatching] = useState(false);

  async function copySummary() {
    await navigator.clipboard.writeText(summary || transcript);
    toast.success("Copied to clipboard");
  }

  async function dispatch(target: string) {
    setDispatching(true);
    try {
      const { dispatched } = await api.dispatch(sessionId, [target]);
      const result = dispatched[target] ?? "done";
      if (result === "sent") toast.success(`Pushed to ${target}`);
      else toast.message(`${target}: ${result}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Dispatch failed");
    } finally {
      setDispatching(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 p-4 sm:p-6">
      {/* Status bar */}
      <div className="flex flex-wrap items-center gap-3 border-2 border-border bg-card px-4 py-3 shadow-brutal">
        <StatusBadge status={status} />
        <span className="text-sm font-bold truncate">{title}</span>
        <span className="ml-auto text-xs text-muted">
          {formatDuration(durationSeconds)} · {formatDate(dateIso)}
        </span>
      </div>

      {/* Split: summary first on mobile, transcript left on desktop */}
      <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="order-2 flex min-h-[16rem] flex-col lg:order-1">
          <CardHeader>
            <CardTitle>Transcript</CardTitle>
          </CardHeader>
          <ScrollArea className="flex-1">
            <div className="max-h-[55vh] overflow-y-auto p-4">
              <p className="text-sm leading-relaxed whitespace-pre-wrap">
                {transcript || <span className="text-muted">No transcript.</span>}
              </p>
            </div>
          </ScrollArea>
        </Card>

        <Card className="order-1 flex min-h-[16rem] flex-col lg:order-2">
          <CardHeader>
            <CardTitle>Summary</CardTitle>
          </CardHeader>
          <ScrollArea className="flex-1">
            <div className="max-h-[55vh] overflow-y-auto p-4">
              {summary ? (
                <ReactMarkdown components={md}>{summary}</ReactMarkdown>
              ) : (
                <p className="text-sm text-muted">
                  No summary generated (set ANTHROPIC_API_KEY on the backend to
                  enable summaries).
                </p>
              )}
            </div>
          </ScrollArea>
        </Card>
      </div>

      {/* Action bar */}
      <div className="flex flex-wrap items-center gap-3 border-2 border-border bg-card px-4 py-3 shadow-brutal">
        <Button variant="default" onClick={copySummary}>
          <Copy className="h-4 w-4" />
          Copy summary
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="primary" disabled={dispatching}>
              <Send className="h-4 w-4" />
              Push to integrations
              <ChevronDown className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onClick={() => dispatch("slack")}>
              <Hash className="h-4 w-4" /> Slack
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => dispatch("email")}>
              <Mail className="h-4 w-4" /> Email
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
