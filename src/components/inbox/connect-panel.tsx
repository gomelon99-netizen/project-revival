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
    <div className="flex size-60 items-center justify-center rounded-xl border border-border bg-white p-4 shadow-soft sm:size-72">
      {src ? (
        <img src={src} alt="QR code to link WhatsApp" className="size-full" />
      ) : (
        <>
          <Loader2 aria-hidden="true" className="size-6 animate-spin text-muted-foreground" />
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
    <div className="mx-auto flex max-w-lg flex-col items-center text-center">
      <div
        aria-hidden="true"
        className="flex size-9 items-center justify-center rounded-xl bg-accent text-primary"
      >
        {icon}
      </div>
      <h2 className="mt-4 text-2xl text-foreground">{title}</h2>
      <div className="mt-3 flex flex-col items-center gap-5 text-sm leading-relaxed text-muted-foreground">
        {children}
      </div>
    </div>
  );
}

function QrStep({ snapshot }: { snapshot: ConnectionSnapshot }) {
  return (
    <div className="mx-auto grid max-w-2xl items-center gap-8 md:grid-cols-[1fr_auto] md:gap-10">
      <div className="text-center md:text-left">
        <h2 className="text-2xl text-foreground">Scan with your phone</h2>
        <ol className="mt-6 space-y-4 text-left text-sm leading-relaxed text-foreground">
          {[
            "Open WhatsApp on your phone.",
            "Go to Settings → Linked Devices.",
            "Tap Link a Device and point your phone at this code.",
          ].map((step, index) => (
            <li key={step} className="flex gap-3">
              <span
                aria-hidden="true"
                className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-medium text-primary"
              >
                {index + 1}
              </span>
              <span className="pt-0.5">{step}</span>
            </li>
          ))}
        </ol>
        <p className="mx-auto mt-6 max-w-xs text-xs leading-relaxed text-muted-foreground md:mx-0">
          The code refreshes by itself. Keep WhatsApp open and your phone online while you scan.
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
    <Button
      size="lg"
      className="h-11 rounded-full shadow-none"
      onClick={connect}
      disabled={starting}
      aria-busy={starting}
    >
      {starting ? (
        <Loader2 aria-hidden="true" className="animate-spin" />
      ) : (
        <QrCode aria-hidden="true" />
      )}{" "}
      {label}
    </Button>
  );

  let content: React.ReactNode;
  if (whatsapp.phase === "loading") {
    content = (
      <Notice icon={<Loader2 className="size-5 animate-spin" />} title="Checking your connection…">
        <p>One moment while we get things ready.</p>
      </Notice>
    );
  } else if (whatsapp.phase === "unconfigured") {
    content = (
      <Notice icon={<PlugZap className="size-5" />} title="The link service isn't set up yet">
        <p>
          relay needs its always-on link service before it can show a QR code. Once the service is
          running and its address and shared key are saved in this app, a Connect WhatsApp button
          appears here.
        </p>
      </Notice>
    );
  } else if (whatsapp.phase === "rejected") {
    content = (
      <Notice icon={<ServerOff className="size-5" />} title="This connection needs attention">
        <p>
          The service is running, but its shared key doesn't match the one saved in this app. Save
          the same key in both places, publish the app again if this is the published site, then
          reload this page.
        </p>
        <Button
          variant="outline"
          className="h-10 rounded-full border-border bg-transparent shadow-none hover:bg-accent"
          onClick={() => window.location.reload()}
        >
          Reload
        </Button>
      </Notice>
    );
  } else if (whatsapp.phase === "unreachable" || !whatsapp.snapshot) {
    content = (
      <Notice icon={<ServerOff className="size-5" />} title="Can't reach the WhatsApp link service">
        <p>
          The service that keeps WhatsApp linked isn't answering. Check that it is running, then
          reload this page. Your saved conversations are safe.
        </p>
        <Button
          variant="outline"
          className="h-10 rounded-full border-border bg-transparent shadow-none hover:bg-accent"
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
          <Notice
            icon={<Loader2 className="size-5 animate-spin" />}
            title="Preparing your QR code…"
          >
            <p>Asking WhatsApp for a pairing code. This takes a few seconds.</p>
          </Notice>
        );
        break;
      case "connecting":
        content = (
          <Notice
            icon={<Loader2 className="size-5 animate-spin" />}
            title="Connecting to WhatsApp…"
          >
            <p>Almost there. Keep your phone online while the link is set up.</p>
          </Notice>
        );
        break;
      case "auth_expired":
        content = (
          <Notice
            icon={<AlertTriangle className="size-5 text-clay" />}
            title="Your WhatsApp link expired"
          >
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
          <Notice
            icon={<AlertTriangle className="size-5 text-clay" />}
            title="WhatsApp is disconnected"
          >
            <p>{snapshot.detail ?? "The link to WhatsApp was closed."}</p>
            {connectButton("Reconnect")}
          </Notice>
        );
        break;
      default:
        content = (
          <Notice icon={<Smartphone className="size-5" />} title="WhatsApp is not connected">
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
    <div className="paper flex flex-1 items-center justify-center overflow-y-auto bg-background px-5 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-3xl">
        <div className="rise mx-auto max-w-xl text-center">
          <p className="mb-3 text-sm text-clay">Your WhatsApp, your call</p>
          <h1 className="text-3xl text-foreground sm:text-4xl">Let's connect your WhatsApp</h1>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Keep your number and the chats you already have. Once connected, you can read and reply
            from your browser while your phone keeps working as usual.
          </p>
        </div>
        <div className="rise card-soft mt-8 w-full p-5 sm:p-8" style={{ animationDelay: "80ms" }}>
          <div aria-live="polite">{content}</div>
        </div>
        <p className="mx-auto mt-6 max-w-md text-center text-xs leading-relaxed text-muted-foreground">
          You can disconnect from WhatsApp's Linked Devices settings at any time.
        </p>
      </div>
    </div>
  );
}
