import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { format } from "date-fns";
import { ArrowLeft, CheckCircle2, Loader2, MailCheck, RotateCcw } from "lucide-react";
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
    <div className="paper flex min-h-dvh flex-col items-center justify-center px-4 py-12">
      <div className="mb-8">
        <Link to="/">
          <Logo />
        </Link>
      </div>

      <div className="card-soft w-full max-w-md space-y-5 p-6">
        {restoredEmail ? (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex size-11 items-center justify-center rounded-full border border-border bg-secondary text-foreground">
              <CheckCircle2 className="size-5 text-emerald-600" />
            </div>
            <h1 className="text-xl text-foreground">Account restored</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              The scheduled deletion for{" "}
              <span className="font-medium text-foreground">{restoredEmail}</span> has been
              canceled. Your data is safe and you can sign back in now.
            </p>
            <Button asChild className="w-full rounded-full">
              <Link to="/auth">Sign in to your workspace</Link>
            </Button>
          </div>
        ) : hasToken ? (
          preview.isLoading ? (
            <div className="flex flex-col items-center gap-3 py-6 text-center">
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Checking restoration link…</p>
            </div>
          ) : !info || !info.found || info.status === "invalid" ? (
            <div className="space-y-4 text-center">
              <h1 className="text-xl text-foreground">Restoration link not valid</h1>
              <p className="text-sm text-muted-foreground">
                This restoration link is invalid or has already been used. You can still submit a
                restoration request with your account email below.
              </p>
              <Button asChild variant="outline" className="w-full">
                <Link to="/restore" search={email ? { email } : {}}>
                  Request a new restoration link
                </Link>
              </Button>
            </div>
          ) : info.status === "restored" ? (
            <div className="space-y-4 text-center">
              <h1 className="text-xl text-foreground">Account already restored</h1>
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{info.email}</span> is active again
                and no longer scheduled for deletion.
              </p>
              <Button asChild className="w-full rounded-full">
                <Link to="/auth">Continue to sign in</Link>
              </Button>
            </div>
          ) : info.expired || info.status === "completed" ? (
            <div className="space-y-4 text-center">
              <h1 className="text-xl text-foreground">Restoration window ended</h1>
              <p className="text-sm text-muted-foreground">
                The 7-day restoration window for{" "}
                <span className="font-medium text-foreground">{info.email}</span> has expired.
              </p>
              <Button asChild variant="outline" className="w-full">
                <Link to="/auth">Back to sign in</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-secondary text-foreground">
                  <RotateCcw className="size-4" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-lg font-medium text-foreground">Restore your account</h1>
                  <p className="truncate text-xs text-muted-foreground">{info.email}</p>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-muted-foreground">
                This account is queued to be wiped out on{" "}
                <span className="font-medium text-foreground">
                  {info.scheduledFor
                    ? format(new Date(info.scheduledFor), "d MMM yyyy")
                    : "the end of the 7-day window"}
                </span>
                . Confirm below to cancel deletion and unlock sign-in.
              </p>

              <Button
                type="button"
                className="w-full rounded-full"
                disabled={confirmMutation.isPending}
                onClick={() => confirmMutation.mutate()}
              >
                {confirmMutation.isPending && <Loader2 className="size-4 animate-spin" />}
                Cancel deletion &amp; restore account
              </Button>
            </div>
          )
        ) : requestResult ? (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex size-11 items-center justify-center rounded-full border border-border bg-secondary text-foreground">
              <MailCheck className="size-5" />
            </div>
            <h1 className="text-xl text-foreground">Restoration request received</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">{requestResult}</p>
            <Button asChild variant="outline" className="w-full">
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
              <h1 className="text-xl text-foreground">Request account restoration</h1>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Accounts scheduled for deletion can be restored within 7 days. Enter your account
                email and we&apos;ll send you a restoration link.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="restore-email" className="text-xs font-medium text-foreground">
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
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="restore-note" className="text-xs font-medium text-foreground">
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
              />
            </div>

            <Button
              type="submit"
              className="w-full rounded-full"
              disabled={!email.trim() || requestMutation.isPending}
            >
              {requestMutation.isPending && <Loader2 className="size-4 animate-spin" />}
              Request restoration
            </Button>

            <div className="pt-1 text-center">
              <Link
                to="/auth"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="size-3.5" />
                Back to sign in
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
