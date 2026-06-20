"use client";

import { Loader2, MicOff, ShieldAlert, Wifi } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 items-center justify-center p-6">
      <Card className="w-full">
        <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
          {children}
        </CardContent>
      </Card>
    </div>
  );
}

export function PermissionPending() {
  return (
    <Centered>
      <div className="flex h-16 w-16 items-center justify-center border-2 border-border bg-primary shadow-brutal">
        <Wifi className="h-8 w-8 text-primary-foreground" />
      </div>
      <p className="text-lg font-bold">Allow microphone access</p>
      <p className="text-sm text-muted">
        Accept the browser prompt to begin recording.
      </p>
    </Centered>
  );
}

export function PermissionDenied({ onRetry }: { onRetry: () => void }) {
  return (
    <Centered>
      <div className="flex h-16 w-16 items-center justify-center border-2 border-border bg-secondary shadow-brutal">
        <MicOff className="h-8 w-8 text-white" />
      </div>
      <p className="text-lg font-bold">Microphone blocked</p>
      <p className="text-sm text-muted">
        Enable mic access in your browser&apos;s site settings, then try again.
      </p>
      <Button variant="primary" onClick={onRetry}>
        Try again
      </Button>
    </Centered>
  );
}

export function Connecting() {
  return (
    <Centered>
      <Loader2 className="h-10 w-10 animate-spin" />
      <p className="text-lg font-bold">Connecting…</p>
      <p className="text-sm text-muted">Establishing the live stream.</p>
    </Centered>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string | null;
  onRetry: () => void;
}) {
  return (
    <Centered>
      <div className="flex h-16 w-16 items-center justify-center border-2 border-border bg-secondary shadow-brutal">
        <ShieldAlert className="h-8 w-8 text-white" />
      </div>
      <p className="text-lg font-bold">Something went wrong</p>
      <p className="text-sm text-muted">{message ?? "The session ended unexpectedly."}</p>
      <Button variant="primary" onClick={onRetry}>
        Retry
      </Button>
    </Centered>
  );
}

export function ProcessingSkeleton() {
  return (
    <div className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 gap-4 p-4 sm:p-6 lg:grid-cols-2">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-40 w-full" />
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-40 w-full" />
      </div>
    </div>
  );
}
