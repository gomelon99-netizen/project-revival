import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { format } from "date-fns";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  confirmAccountRestoration,
  previewAccountRestoration,
  requestAccountRestoration,
} from "@/lib/account.functions";

export const Route = createFileRoute("/restore")({
  validateSearch: (search: Record<string, unknown>): { token?: string; email?: string } => {
    const token =
      typeof search["token"] === "string" && search["token"].trim()
        ? search["token"].trim()
        : undefined;
    const email =
      typeof search["email"] === "string" && search["email"].trim()
        ? search["email"].trim()
        : undefined;
    return {
      ...(token ? { token } : {}),
      ...(email ? { email } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Restore account — relay" },
      {
        name: "description",
        content: "Request or confirm restoration for a scheduled account deletion.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: RestoreAccountPage,
});

function RestoreAccountPage() {
  const { token, email: initialEmail } = Route.useSearch();
  const previewFn = useServerFn(previewAccountRestoration);
  const confirmFn = useServerFn(confirmAccountRestoration);
  const requestFn = useServerFn(requestAccountRestoration);

  const [email, setEmail] = useState(initialEmail ?? "");
  const [note, setNote] = useState("");
  const [requestResult, setRequestResult] = useState<string | null>(null);
  const [restoredEmail, setRestoredEmail] = useState<string | null>(null);

  const hasToken = Boolean(token && token.length >= 16);

  const preview = useQuery({
    queryKey: ["account-restoration-preview", token],
    queryFn: () => previewFn({ data: { token: token ?? "" } }),
    enabled: hasToken,
    retry: false,
  });

  const confirmMutation = useMutation({
    mutationFn: () => confirmFn({ data: { token: token ?? "" } }),
    onSuccess: (res) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setRestoredEmail(res.email);
      toast.success("Your account has been restored.");
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not restore your account."),
  });

  const requestMutation = useMutation({
    mutationFn: () =>
      requestFn({
        data: {
          email: email.trim(),
          note: note.trim(),
          origin: typeof window !== "undefined" ? window.location.origin : undefined,
        },
      }),
    onSuccess: (res) => {
      setRequestResult(res.message);
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not submit restoration request."),
  });

  const info = preview.data;

  return (
    <div className="min-h-dvh bg-background px-5 py-10 text-foreground sm:px-8 sm:py-16">
      <div className="mx-auto w-full max-w-[420px]">
        <div className="mb-10 flex items-center justify-between gap-4">
          <Link to="/" className="w-fit">
            <Logo tone="mono" />
          </Link>
          <Link
            to="/auth"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Sign in
          </Link>
        </div>

        {restoredEmail ? (
          <div>
            <h1 className="text-[1.5rem] font-bold leading-tight tracking-[-0.025em] text-foreground">
              Account restored
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Scheduled deletion for{" "}
              <span className="font-medium text-foreground">{restoredEmail}</span> has been
              canceled. Your conversations and settings remain intact, and you can sign back in now.
            </p>
            <Button
              asChild
              className="mt-6 h-10 w-full rounded-lg bg-foreground text-sm font-semibold text-background shadow-none hover:bg-foreground/90"
            >
              <Link to="/auth">Sign in to your workspace</Link>
            </Button>
          </div>
        ) : hasToken ? (
          preview.isLoading ? (
            <div className="flex items-center gap-3 py-6 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Checking restoration link…
            </div>
          ) : !info || !info.found || info.status === "invalid" ? (
            <div>
              <h1 className="text-[1.5rem] font-bold leading-tight tracking-[-0.025em] text-foreground">
                Restoration link not valid
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                This restoration link is invalid or has already been used. You can still submit a
                restoration request using your account email.
              </p>
              <Button asChild variant="outline" className="mt-6 h-10 w-full rounded-lg shadow-none">
                <Link to="/restore" search={email ? { email } : {}}>
                  Request a new restoration link
                </Link>
              </Button>
            </div>
          ) : info.status === "restored" ? (
            <div>
              <h1 className="text-[1.5rem] font-bold leading-tight tracking-[-0.025em] text-foreground">
                Account already restored
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                <span className="font-medium text-foreground">{info.email}</span> is active again
                and no longer scheduled for deletion.
              </p>
              <Button
                asChild
                className="mt-6 h-10 w-full rounded-lg bg-foreground text-sm font-semibold text-background shadow-none hover:bg-foreground/90"
              >
                <Link to="/auth">Continue to sign in</Link>
              </Button>
            </div>
          ) : info.expired || info.status === "completed" ? (
            <div>
              <h1 className="text-[1.5rem] font-bold leading-tight tracking-[-0.025em] text-foreground">
                Restoration window ended
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                The 7-day restoration window for{" "}
                <span className="font-medium text-foreground">{info.email}</span> has expired.
              </p>
              <Button asChild variant="outline" className="mt-6 h-10 w-full rounded-lg shadow-none">
                <Link to="/auth">Back to sign in</Link>
              </Button>
            </div>
          ) : (
            <div>
              <h1 className="text-[1.5rem] font-bold leading-tight tracking-[-0.025em] text-foreground">
                Restore your account
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Confirm below to cancel the scheduled deletion and unlock sign-in for your
                workspace.
              </p>

              <dl className="mt-5 divide-y divide-border border-y border-border text-[13px]">
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-muted-foreground">Account</dt>
                  <dd className="min-w-0 truncate font-medium text-foreground">{info.email}</dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-muted-foreground">Scheduled wipe</dt>
                  <dd className="font-medium tabular-nums text-foreground">
                    {info.scheduledFor
                      ? format(new Date(info.scheduledFor), "d MMM yyyy")
                      : "Within 7 days"}
                  </dd>
                </div>
              </dl>

              <Button
                type="button"
                className="mt-6 h-10 w-full rounded-lg bg-foreground text-sm font-semibold text-background shadow-none hover:bg-foreground/90"
                disabled={confirmMutation.isPending}
                onClick={() => confirmMutation.mutate()}
              >
                {confirmMutation.isPending && <Loader2 className="size-4 animate-spin" />}
                Cancel deletion &amp; restore account
              </Button>
            </div>
          )
        ) : requestResult ? (
          <div>
            <h1 className="text-[1.5rem] font-bold leading-tight tracking-[-0.025em] text-foreground">
              Check your email
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{requestResult}</p>
            <Button asChild variant="outline" className="mt-6 h-10 w-full rounded-lg shadow-none">
              <Link to="/auth">Back to sign in</Link>
            </Button>
          </div>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              requestMutation.mutate();
            }}
          >
            <div>
              <h1 className="text-[1.5rem] font-bold leading-tight tracking-[-0.025em] text-foreground">
                Request account restoration
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Accounts scheduled for deletion can be restored within 7 days. Enter your account
                email and we&apos;ll send a restoration link.
              </p>
            </div>

            <div className="space-y-1.5 pt-1">
              <Label htmlFor="restore-email" className="text-xs font-semibold text-foreground">
                Account email
              </Label>
              <Input
                id="restore-email"
                type="email"
                required
                placeholder="you@company.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={requestMutation.isPending}
                className="h-10 rounded-lg border-border bg-background px-3.5 text-sm shadow-none"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="restore-note" className="text-xs font-semibold text-foreground">
                Note (optional)
              </Label>
              <Textarea
                id="restore-note"
                rows={3}
                maxLength={500}
                placeholder="Anything we should know about your restoration request…"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                disabled={requestMutation.isPending}
                className="rounded-lg border-border bg-background text-sm shadow-none"
              />
            </div>

            <Button
              type="submit"
              className="h-10 w-full rounded-lg bg-foreground text-sm font-semibold text-background shadow-none hover:bg-foreground/90"
              disabled={!email.trim() || requestMutation.isPending}
            >
              {requestMutation.isPending && <Loader2 className="size-4 animate-spin" />}
              Request restoration
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
