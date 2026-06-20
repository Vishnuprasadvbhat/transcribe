import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-lg font-bold lowercase tracking-tight",
        className
      )}
    >
      <span className="inline-block h-4 w-4 border-2 border-border bg-primary" />
      kscribe
    </span>
  );
}
