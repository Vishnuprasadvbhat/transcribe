"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiError } from "@/lib/api";
import { API_BASE } from "@/lib/config";
import { useAuth } from "@/store/auth";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const setAuth = useAuth((s) => s.setAuth);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isLogin = mode === "login";

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { access_token } = isLogin
        ? await api.login(username, password)
        : await api.register(username, password);
      setAuth(access_token, username);
      router.replace("/dashboard");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Something went wrong. Try again."
      );
      setLoading(false);
    }
  }

  return (
    <div className="relative flex flex-1 flex-col items-center justify-center gap-8 px-4 py-12">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>

      <Logo className="text-2xl" />

      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>{isLogin ? "Welcome back" : "Create account"}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                minLength={3}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete={isLogin ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>

            {error && (
              <p className="border-2 border-secondary bg-secondary/10 px-3 py-2 text-sm text-secondary">
                {error}
              </p>
            )}

            <Button type="submit" variant="primary" disabled={loading}>
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  {isLogin ? "Log in" : "Register"}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>

            <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted">
              <span className="h-0.5 flex-1 bg-border" />
              or
              <span className="h-0.5 flex-1 bg-border" />
            </div>

            <Button
              type="button"
              variant="default"
              onClick={() => {
                window.location.href = `${API_BASE}/api/auth/google/login`;
              }}
            >
              <span className="flex h-4 w-4 items-center justify-center border-2 border-border bg-primary text-[10px] font-bold text-primary-foreground">
                G
              </span>
              Continue with Google
            </Button>

            <p className="text-center text-sm text-muted">
              {isLogin ? "No account? " : "Have an account? "}
              <Link
                href={isLogin ? "/register" : "/login"}
                className="font-bold text-foreground underline underline-offset-4"
              >
                {isLogin ? "Register" : "Log in"}
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
