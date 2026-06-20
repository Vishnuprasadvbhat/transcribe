"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/store/auth";

export default function RootGate() {
  const router = useRouter();
  const { token, hydrated } = useAuth();

  useEffect(() => {
    if (!hydrated) return;
    router.replace(token ? "/dashboard" : "/login");
  }, [token, hydrated, router]);

  return (
    <div className="flex flex-1 items-center justify-center p-8 text-sm uppercase tracking-widest text-muted">
      kscribe…
    </div>
  );
}
