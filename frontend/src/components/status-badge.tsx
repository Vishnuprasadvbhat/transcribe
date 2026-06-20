import { Check, Loader, Mic, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { SessionStatus } from "@/lib/types";

const MAP: Record<
  SessionStatus,
  { label: string; variant: "success" | "danger" | "primary" | "muted"; Icon: typeof Check }
> = {
  completed: { label: "Completed", variant: "success", Icon: Check },
  recording: { label: "Recording", variant: "danger", Icon: Mic },
  processing: { label: "Processing", variant: "primary", Icon: Loader },
  created: { label: "Created", variant: "muted", Icon: Loader },
  failed: { label: "Failed", variant: "danger", Icon: X },
};

export function StatusBadge({ status }: { status: SessionStatus }) {
  const { label, variant, Icon } = MAP[status] ?? MAP.created;
  return (
    <Badge variant={variant}>
      <Icon className="h-3 w-3" />
      {label}
    </Badge>
  );
}
