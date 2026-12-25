import { AlertTriangle, Loader2, PlugZap, QrCode, ServerOff, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useWhatsApp } from "@/hooks/use-whatsapp";
import type { ConnectionSnapshot } from "@/lib/whatsapp-api";

function QrImage({ value }: { value: string | null }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (!value) {
      setSrc(null);
      return;
    }
    void import("qrcode")
      .then((qrcode) =>
        qrcode.toDataURL(value, { width: 560, margin: 1, errorCorrectionLevel: "L" }),
      )
      .then((url) => {
        if (!cancelled) setSrc(url);
      })
      .catch(() => {
        if (!cancelled) setSrc(null);
      });
    return () => {
      cancelled = true;
    };
  }, [value]);

  return (
    <div className="flex size-44 items-center justify-center rounded-lg border border-border bg-white p-2.5 sm:size-60 sm:p-3">
      {src ? (
        <img src={src} alt="QR code to link WhatsApp" className="size-full" />
      ) : (
        <>
          <Loader2 aria-hidden="true" className="size-5 animate-spin text-muted-foreground" />
          <span className="sr-only" role="status">
            Preparing your QR code
          </span>
        </>
      )}
    </div>
  );
}

function Notice({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-2.5 text-left sm:gap-3.5">
      <div aria-hidden="true" className="mt-0.5 shrink-0 text-muted-foreground">
        {icon}
      </div>
      <div className="min-w-0 flex-1 space-y-1.5 sm:space-y-2">
        <h2 className="text-[13px] font-semibold text-foreground sm:text-[15px]">{title}</h2>
        <div className="space-y-3 text-xs leading-relaxed text-muted-foreground sm:space-y-4 sm:text-sm">
          {children}
        </div>
      </div>
    </div>
  );
}

function QrStep({ snapshot }: { snapshot: ConnectionSnapshot }) {
  return (
    <div className="grid items-center gap-5 sm:grid-cols-[1fr_auto] sm:gap-8">
      <div>
        <h2 className="text-[13px] font-semibold text-foreground sm:text-[15px]">
          Scan with your phone
        </h2>
        <ol className="mt-2.5 space-y-2 text-xs leading-relaxed text-foreground sm:mt-4 sm:space-y-3 sm:text-sm">
          {[
            "Open WhatsApp on your phone.",
            "Go to Settings → Linked Devices.",
            "Tap Link a Device and point your phone at this code.",
          ].map((step, index) => (
            <li key={step} className="flex gap-2.5 sm:gap-3">
              <span
                aria-hidden="true"
                className="w-4 shrink-0 font-mono text-[11px] leading-5 text-muted-foreground sm:text-xs sm:leading-6"
              >
                {index + 1}.
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground sm:mt-5 sm:text-xs">
          The code refreshes automatically. Keep WhatsApp open while you scan.
        </p>
      </div>
      <div className="justify-self-center sm:justify-self-end">
        <QrImage value={snapshot.qr} />
      </div>
    </div>
  );
}

export function ConnectPanel() {
  const whatsapp = useWhatsApp();
  const [starting, setStarting] = useState(false);

  const connect = async () => {
    setStarting(true);
    try {
      await whatsapp.connect();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start the connection.");
    } finally {
      setStarting(false);
    }
  };

  const connectButton = (label: string) => (
    <Button
      size="sm"
      className="h-8 rounded-md px-3 text-xs font-medium shadow-none sm:h-9 sm:px-4 sm:text-sm"
      onClick={connect}
      disabled={starting}
      aria-busy={starting}
    >
      {starting ? (
        <Loader2 aria-hidden="true" className="size-3.5 animate-spin sm:size-4" />
      ) : (
        <QrCode aria-hidden="true" className="size-3.5 sm:size-4" />
      )}
      {label}
    </Button>
  );

  let content: React.ReactNode;
  if (whatsapp.phase === "loading") {
    content = (
      <Notice icon={<Loader2 className="size-4 animate-spin" />} title="Checking connection">
        <p>One moment while we check your WhatsApp link.</p>
      </Notice>
    );
  } else if (whatsapp.phase === "unconfigured") {
    content = (
      <Notice icon={<PlugZap className="size-4" />} title="Link service isn't configured">
        <p>
          Add the link service URL and shared key to this app's environment variables to enable QR
          pairing.
        </p>
      </Notice>
    );
  } else if (whatsapp.phase === "rejected") {
    content = (
      <Notice icon={<ServerOff className="size-4" />} title="Shared key mismatch">
        <p>
          The link service answered, but rejected this app's key. Check that the same key is set in
          both places, then reload.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="h-9 rounded-md border-border px-4 text-sm shadow-none"
          onClick={() => window.location.reload()}
        >
          Reload
        </Button>
      </Notice>
    );
  } else if (whatsapp.phase === "unreachable" || !whatsapp.snapshot) {
    content = (
      <Notice icon={<ServerOff className="size-4" />} title="Can't reach the link service">
        <p>
          Check that the WhatsApp link service is running, then reload. Your saved conversations are
          safe.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="h-9 rounded-md border-border px-4 text-sm shadow-none"
          onClick={() => window.location.reload()}
        >
          Reload
        </Button>
      </Notice>
    );
  } else {
    const snapshot = whatsapp.snapshot;
    switch (snapshot.status) {
      case "waiting_qr":
        content = <QrStep snapshot={snapshot} />;
        break;
      case "initializing":
        content = (
          <Notice icon={<Loader2 className="size-4 animate-spin" />} title="Preparing QR code">
            <p>Asking WhatsApp for a pairing code. This takes a few seconds.</p>
          </Notice>
        );
        break;
      case "connecting":
        content = (
          <Notice icon={<Loader2 className="size-4 animate-spin" />} title="Connecting">
            <p>Keep your phone online while the link finishes setting up.</p>
          </Notice>
        );
        break;
      case "auth_expired":
        content = (
          <Notice
            icon={<AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />}
            title="WhatsApp link expired"
          >
            <p>
              {snapshot.detail ??
                "This device was unlinked from WhatsApp. Scan a new QR code to reconnect."}
            </p>
            <div>{connectButton("Reconnect WhatsApp")}</div>
          </Notice>
        );
        break;
      case "disconnected":
        content = (
          <Notice
            icon={<AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />}
            title="WhatsApp is disconnected"
          >
            <p>{snapshot.detail ?? "The link to WhatsApp was closed."}</p>
            <div>{connectButton("Reconnect")}</div>
          </Notice>
        );
        break;
      default:
        content = (
          <Notice icon={<Smartphone className="size-4" />} title="No number linked">
            <p>
              {snapshot.detail ??
                "Link your existing WhatsApp account to read and reply from here. Your phone keeps working normally."}
            </p>
            <div>{connectButton("Connect WhatsApp")}</div>
          </Notice>
        );
    }
  }

  return (
    <div className="flex flex-1 items-start justify-center overflow-y-auto bg-background px-3 py-3.5 sm:items-center sm:px-6 sm:py-10">
      <div className="w-full max-w-xl">
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="border-b border-border px-3.5 py-2.5 sm:px-6 sm:py-4">
            <h1 className="text-sm font-semibold tracking-tight text-foreground sm:text-lg">
              Connect WhatsApp
            </h1>
          </div>
          <div className="px-3.5 py-3.5 sm:px-6 sm:py-6" aria-live="polite">
            {content}
          </div>
        </div>
        <p className="mt-2 text-[10.5px] text-muted-foreground sm:mt-3 sm:text-xs">
          You can unlink anytime from WhatsApp → Linked devices.
        </p>
      </div>
    </div>
  );
}
