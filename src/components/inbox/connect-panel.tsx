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
    <div className="flex size-64 items-center justify-center rounded-2xl border border-border bg-white p-3 sm:size-72">
      {src ? (
        <img src={src} alt="QR code to link WhatsApp" className="size-full" />
      ) : (
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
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
    <div className="mx-auto flex max-w-md flex-col items-center text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
        {icon}
      </div>
      <h1 className="mt-5 text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
      <div className="mt-2 space-y-4 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </div>
  );
}

function QrStep({ snapshot }: { snapshot: ConnectionSnapshot }) {
  return (
    <div className="mx-auto grid max-w-3xl items-center gap-8 md:grid-cols-[1fr_auto]">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Scan to link your WhatsApp
        </h1>
        <ol className="mt-5 space-y-3 text-sm text-foreground">
          {[
            "Open WhatsApp on your phone.",
            "Go to Settings → Linked Devices.",
            "Tap Link a Device and point your phone at this code.",
          ].map((step, index) => (
            <li key={step} className="flex gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
                {index + 1}
              </span>
              <span className="pt-0.5">{step}</span>
            </li>
          ))}
        </ol>
        <p className="mt-5 text-xs text-muted-foreground">
          The code refreshes by itself. WhatsApp keeps working on your phone as usual.
        </p>
      </div>
      <div className="justify-self-center">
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
    <Button size="lg" onClick={connect} disabled={starting}>
      {starting ? <Loader2 className="animate-spin" /> : <QrCode />} {label}
    </Button>
  );

  let content: React.ReactNode;
  if (whatsapp.phase === "loading") {
    content = (
      <Notice icon={<Loader2 className="size-6 animate-spin" />} title="Checking your connection…">
        <p>One moment.</p>
      </Notice>
    );
  } else if (whatsapp.phase === "unconfigured") {
    content = (
      <Notice icon={<PlugZap className="size-6" />} title="WhatsApp link service isn't set up yet">
        <p>
          Relay needs its always-on link service before it can show a QR code. Once the service is
          running and its address and shared key are saved in this app, a Connect WhatsApp button
          appears here.
        </p>
      </Notice>
    );
  } else if (whatsapp.phase === "rejected") {
    content = (
      <Notice
        icon={<ServerOff className="size-6" />}
        title="The WhatsApp link service refused this app"
      >
        <p>
          The service is running, but its shared key doesn't match the one saved in this app. Save
          the same key in both places, publish the app again if this is the published site, then
          reload this page.
        </p>
        <Button variant="outline" onClick={() => window.location.reload()}>
          Reload
        </Button>
      </Notice>
    );
  } else if (whatsapp.phase === "unreachable" || !whatsapp.snapshot) {
    content = (
      <Notice icon={<ServerOff className="size-6" />} title="Can't reach the WhatsApp link service">
        <p>
          The service that keeps WhatsApp linked isn't answering. Check that it is running, then
          reload this page. Your saved conversations are safe.
        </p>
        <Button variant="outline" onClick={() => window.location.reload()}>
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
          <Notice
            icon={<Loader2 className="size-6 animate-spin" />}
            title="Preparing your QR code…"
          >
            <p>Asking WhatsApp for a pairing code. This takes a few seconds.</p>
          </Notice>
        );
        break;
      case "connecting":
        content = (
          <Notice
            icon={<Loader2 className="size-6 animate-spin" />}
            title="Connecting to WhatsApp…"
          >
            <p>Almost there. Keep your phone online while the link is set up.</p>
          </Notice>
        );
        break;
      case "auth_expired":
        content = (
          <Notice icon={<AlertTriangle className="size-6" />} title="Your WhatsApp link expired">
            <p>
              {snapshot.detail ??
                "This device was unlinked from WhatsApp. Scan a new QR code to reconnect."}
            </p>
            {connectButton("Connect WhatsApp again")}
          </Notice>
        );
        break;
      case "disconnected":
        content = (
          <Notice icon={<AlertTriangle className="size-6" />} title="WhatsApp is disconnected">
            <p>{snapshot.detail ?? "The link to WhatsApp was closed."}</p>
            {connectButton("Reconnect")}
          </Notice>
        );
        break;
      default:
        content = (
          <Notice icon={<Smartphone className="size-6" />} title="WhatsApp is not connected">
            <p>
              {snapshot.detail ??
                "Link your existing WhatsApp account to read and answer your chats from this dashboard. Your phone keeps working as usual."}
            </p>
            {connectButton("Connect WhatsApp")}
          </Notice>
        );
    }
  }

  return (
    <div className="flex flex-1 items-center justify-center overflow-y-auto px-5 py-10">
      {content}
    </div>
  );
}
