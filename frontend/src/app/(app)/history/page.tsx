"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { SessionSummary } from "@/lib/types";

export default function HistoryPage() {
  const [search, setSearch] = useState("");
  const [sessions, setSessions] = useState<SessionSummary[] | null>(null);

  useEffect(() => {
    setSessions(null);
    const t = setTimeout(() => {
      api
        .listSessions({ limit: 100, search: search || undefined })
        .then(setSessions)
        .catch(() => setSessions([]));
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  return (
    <div className="mx-auto w-full max-w-5xl flex-1 p-4 sm:p-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-xl font-bold uppercase tracking-wide">History</h1>
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input
            placeholder="Search…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {sessions === null ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <div className="border-2 border-border bg-card p-12 text-center shadow-brutal">
          <p className="text-sm font-bold uppercase tracking-wide">No sessions found</p>
          <p className="mt-1 text-sm text-muted">
            {search ? "Try a different search." : "Record your first session to see it here."}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden sm:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {sessions.map((s) => (
                  <TableRow key={s.session_id} className="hover:bg-primary/10">
                    <TableCell className="font-semibold">
                      <Link href={`/session/${s.session_id}`} className="block">
                        {s.title}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted">{formatDate(s.created_at)}</TableCell>
                    <TableCell>
                      <StatusBadge status={s.status} />
                    </TableCell>
                    <TableCell>
                      <Link href={`/session/${s.session_id}`} aria-label="Open">
                        <ChevronRight className="h-4 w-4" />
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Mobile cards */}
          <div className="flex flex-col gap-3 sm:hidden">
            {sessions.map((s) => (
              <Link
                key={s.session_id}
                href={`/session/${s.session_id}`}
                className="press flex flex-col gap-2 border-2 border-border bg-card p-3 shadow-brutal"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-bold">{s.title}</span>
                  <ChevronRight className="h-4 w-4 shrink-0" />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted">{formatDate(s.created_at)}</span>
                  <StatusBadge status={s.status} />
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
