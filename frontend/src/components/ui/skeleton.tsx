import { cn } from "@/lib/utils";

export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "animate-pulse border-2 border-border bg-muted/30",
        className
      )}
      {...props}
    />
  );
}
