import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { MessagesSquare, QrCode, ShieldCheck } from "lucide-react";
import { useEffect } from "react";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Relay — your WhatsApp inbox on the web" },
      {
        name: "description",
        content: "Link your existing WhatsApp account with a QR code and read and answer your chats from a clean web dashboard.",
      },
      { property: "og:title", content: "Relay — your WhatsApp inbox on the web" },
      {
        property: "og:description",
        content: "Link your existing WhatsApp account with a QR code and read and answer your chats from a clean web dashboard.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const POINTS = [
  { icon: QrCode, title: "Link in seconds", text: "Scan one QR code from WhatsApp's Linked Devices screen." },
  { icon: MessagesSquare, title: "Two-way messaging", text: "Read chats and reply in real time, from any browser." },
  { icon: ShieldCheck, title: "Private by design", text: "Your WhatsApp login is encrypted and never shared." },
];

function Index() {
  const navigate = useNavigate();

  // Signed-in people go straight to their conversations.
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/inbox", replace: true });
    });
  }, [navigate]);

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-5">
        <Logo />
        <Button asChild variant="ghost">
          <Link to="/auth">Sign in</Link>
        </Button>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-5 pb-16 pt-8">
        <p className="text-sm font-medium text-primary">WhatsApp, on your desk</p>
        <h1 className="mt-3 max-w-2xl text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Your WhatsApp conversations in one calm web inbox.
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
          Relay links to the WhatsApp account you already use. Scan a QR code once, then read and answer your chats from
          the browser while your phone keeps working as usual.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link to="/auth">Get started</Link>
          </Button>
        </div>

        <ul className="mt-14 grid gap-4 sm:grid-cols-3">
          {POINTS.map((point) => (
            <li key={point.title} className="rounded-2xl border border-border bg-card p-5">
              <point.icon className="size-5 text-primary" aria-hidden="true" />
              <h2 className="mt-3 text-sm font-semibold text-foreground">{point.title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{point.text}</p>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
