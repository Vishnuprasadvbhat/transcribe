"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Check, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { api, ApiError } from "@/lib/api";
import type { UserPublic } from "@/lib/types";

type TestState = "idle" | "testing" | "ok" | "fail";

export default function SettingsPage() {
  const [user, setUser] = useState<UserPublic | null>(null);
  const [slack, setSlack] = useState("");
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [test, setTest] = useState<TestState>("idle");
  const [emailTest, setEmailTest] = useState<TestState>("idle");

  useEffect(() => {
    api
      .me()
      .then((u) => {
        setUser(u);
        setSlack(u.integrations?.slack_webhook ?? "");
        setEmail(u.integrations?.email_target ?? "");
      })
      .catch(() => setUser(null));
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateIntegrations({
        slack_webhook: slack || null,
        email_target: email || null,
      });
      toast.success("Settings saved");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function runTest(
    target: "slack" | "email",
    setter: (s: TestState) => void
  ) {
    setter("testing");
    try {
      const { result } = await api.testIntegration(target);
      if (result === "sent") setter("ok");
      else {
        setter("fail");
        toast.message(`${target}: ${result}`);
      }
    } catch (err) {
      setter("fail");
      toast.error(err instanceof ApiError ? err.message : "Test failed");
    }
  }

  if (!user) {
    return (
      <div className="mx-auto w-full max-w-2xl flex-1 p-4 sm:p-6">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl flex-1 p-4 sm:p-6">
      <h1 className="mb-4 text-xl font-bold uppercase tracking-wide">Settings</h1>

      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <span className="text-sm text-muted">Username</span>
            <span className="font-bold">{user.username}</span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Integrations</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={save} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="slack">Slack webhook URL</Label>
                <div className="flex gap-2">
                  <Input
                    id="slack"
                    placeholder="https://hooks.slack.com/services/…"
                    value={slack}
                    onChange={(e) => {
                      setSlack(e.target.value);
                      setTest("idle");
                    }}
                  />
                  <Button
                    type="button"
                    variant="default"
                    onClick={() => runTest("slack", setTest)}
                    disabled={!slack || test === "testing"}
                    className="shrink-0"
                  >
                    {test === "testing" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : test === "ok" ? (
                      <Check className="h-4 w-4 text-success" />
                    ) : test === "fail" ? (
                      <X className="h-4 w-4 text-secondary" />
                    ) : (
                      "Test"
                    )}
                  </Button>
                </div>
                {test === "ok" && (
                  <span className="text-xs font-bold uppercase tracking-wide text-success">
                    ✓ Connected
                  </span>
                )}
                {test === "fail" && (
                  <span className="text-xs font-bold uppercase tracking-wide text-secondary">
                    ✗ Failed
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="email">Email target</Label>
                <div className="flex gap-2">
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@localnetwork.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setEmailTest("idle");
                    }}
                  />
                  <Button
                    type="button"
                    variant="default"
                    onClick={() => runTest("email", setEmailTest)}
                    disabled={!email || emailTest === "testing"}
                    className="shrink-0"
                  >
                    {emailTest === "testing" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : emailTest === "ok" ? (
                      <Check className="h-4 w-4 text-success" />
                    ) : emailTest === "fail" ? (
                      <X className="h-4 w-4 text-secondary" />
                    ) : (
                      "Test"
                    )}
                  </Button>
                </div>
                {emailTest === "fail" && (
                  <span className="text-xs font-bold uppercase tracking-wide text-secondary">
                    ✗ Failed — check server SMTP config
                  </span>
                )}
              </div>

              <Button type="submit" variant="primary" disabled={saving} className="self-start">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save changes"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
