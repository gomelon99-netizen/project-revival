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
    <div className="flex size-52 items-center justify-center rounded-lg border border-border bg-white p-3 sm:size-60">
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
    <div className="flex items-start gap-3.5 text-left">
      <div aria-hidden="true" className="mt-0.5 shrink-0 text-muted-foreground">
        {icon}
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
        <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">{children}</div>
      </div>
    </div>
  );
}

function QrStep({ snapshot }: { snapshot: ConnectionSnapshot }) {
  return (
    <div className="grid items-center gap-8 sm:grid-cols-[1fr_auto]">
      <div>
        <h2 className="text-[15px] font-semibold text-foreground">Scan with your phone</h2>
        <ol className="mt-4 space-y-3 text-sm leading-relaxed text-foreground">
          {[
            "Open WhatsApp on your phone.",
            "Go to Settings → Linked Devices.",
            "Tap Link a Device and point your phone at this code.",
          ].map((step, index) => (
            <li key={step} className="flex gap-3">
              <span
                aria-hidden="true"
                className="w-4 shrink-0 font-mono text-xs leading-6 text-muted-foreground"
              >
                {index + 1}.
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        <p className="mt-5 text-xs leading-relaxed text-muted-foreground">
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
      className="h-9 rounded-md px-4 text-sm font-medium shadow-none"
      onClick={connect}
      disabled={starting}
      aria-busy={starting}
    >
      {starting ? (
        <Loader2 aria-hidden="true" className="size-4 animate-spin" />
      ) : (
        <QrCode aria-hidden="true" className="size-4" />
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
    <div className="flex flex-1 items-center justify-center overflow-y-auto bg-background px-4 py-10 sm:px-6">
      <div className="w-full max-w-xl">
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="border-b border-border px-5 py-4 sm:px-6">
            <h1 className="text-lg font-semibold tracking-tight text-foreground">
              Connect WhatsApp
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Link your existing number to manage chats from your browser.
            </p>
          </div>
          <div className="px-5 py-6 sm:px-6" aria-live="polite">
            {content}
          </div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          You can unlink anytime from WhatsApp → Linked devices.
        </p>
      </div>
    </div>
  );
}
