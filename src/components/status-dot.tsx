import { cn } from "@/lib/utils";
import type { ConnectionStatus } from "@/lib/whatsapp-api";

const TONES: Record<ConnectionStatus, string> = {
  connected: "bg-success",
  initializing: "bg-warning animate-pulse",
  waiting_qr: "bg-warning animate-pulse",
  connecting: "bg-warning animate-pulse",
  reconnecting: "bg-warning animate-pulse",
  not_connected: "bg-muted-foreground/50",
  disconnected: "bg-destructive",
  auth_expired: "bg-destructive",
};

export function StatusDot({
  status,
  className,
}: {
  status: ConnectionStatus | null;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block size-2.5 shrink-0 rounded-full",
        status ? TONES[status] : "bg-muted-foreground/30",
        className,
      )}
    />
  );
}
