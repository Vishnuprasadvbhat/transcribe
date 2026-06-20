"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/store/auth";

function CallbackInner() {
  const router = useRouter();
  const params = useSearchParams();
  const setAuth = useAuth((s) => s.setAuth);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = params.get("token");
    const username = params.get("username");
    const err = params.get("error");
    if (err) {
      setError(err);
      return;
    }
    if (token) {
      setAuth(token, username ?? "");
      router.replace("/dashboard");
    } else {
      setError("missing_token");
    }
  }, [params, router, setAuth]);

  if (error) {
    return (
      <Card className="w-full max-w-sm">
        <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
          <p className="font-bold uppercase tracking-wide text-secondary">
            Sign-in failed
          </p>
          <p className="text-sm text-muted">{error.replace(/_/g, " ")}</p>
          <Button asChild variant="primary">
            <Link href="/login">Back to login</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3 text-muted">
      <Loader2 className="h-8 w-8 animate-spin" />
      <p className="text-sm uppercase tracking-widest">Signing you in…</p>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-8 p-6">
      <Logo className="text-2xl" />
      <Suspense fallback={<Loader2 className="h-8 w-8 animate-spin" />}>
        <CallbackInner />
      </Suspense>
    </div>
  );
}
