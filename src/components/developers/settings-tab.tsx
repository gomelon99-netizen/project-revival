import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateDeveloperSettings } from "@/lib/developer/portal.functions";
import { fetchDeveloperSettingsDirect } from "@/lib/developer/queries";

export function SettingsTab({ schemaReady }: { schemaReady: boolean }) {
  const queryClient = useQueryClient();
  const saveSettings = useServerFn(updateDeveloperSettings);

  const query = useQuery({
    queryKey: ["dev-settings"],
    queryFn: fetchDeveloperSettingsDirect,
  });

  const [allowNever, setAllowNever] = useState(true);
  const [rateLimit, setRateLimit] = useState(60);
  const [maxAttempts, setMaxAttempts] = useState(5);
  const [requireHttps, setRequireHttps] = useState(true);

  useEffect(() => {
    const s = query.data?.settings;
    if (!s) return;
    setAllowNever(s.allowNonExpiringKeys);
    setRateLimit(s.defaultRateLimitPerMin);
    setMaxAttempts(s.webhookMaxAttempts);
    setRequireHttps(s.requireHttpsWebhooks);
  }, [query.data]);

  const mutation = useMutation({
    mutationFn: () =>
      saveSettings({
        data: {
          allowNonExpiringKeys: allowNever,
          defaultRateLimitPerMin: Math.max(1, Math.min(600, rateLimit)),
          webhookMaxAttempts: Math.max(1, Math.min(10, maxAttempts)),
          requireHttpsWebhooks: requireHttps,
        },
      }),
    onSuccess: () => {
      toast.success("Developer settings saved.");
      void queryClient.invalidateQueries({ queryKey: ["dev-settings"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not save settings."),
  });

  return (
    <div className="max-w-xl space-y-4 sm:space-y-5">
      <div>
        <h2 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
          Developer Settings
        </h2>
        <p className="text-[11px] text-muted-foreground sm:text-xs">
          Configure account-level defaults for API keys, rate limits, and webhook delivery security.
        </p>
      </div>

      <div className="space-y-4 rounded-lg border border-border bg-card p-4 text-xs sm:p-5">
        <div className="space-y-1.5">
          <Label htmlFor="dev-rate" className="text-xs font-medium">
            Default API rate limit (requests / minute)
          </Label>
          <Input
            id="dev-rate"
            type="number"
            min={1}
            max={600}
            value={rateLimit}
            onChange={(e) => setRateLimit(Number(e.target.value) || 60)}
            className="h-9 w-full rounded-md font-mono text-sm sm:max-w-[160px]"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="dev-retries" className="text-xs font-medium">
            Maximum webhook retry attempts
          </Label>
          <Input
            id="dev-retries"
            type="number"
            min={1}
            max={10}
            value={maxAttempts}
            onChange={(e) => setMaxAttempts(Number(e.target.value) || 5)}
            className="h-9 w-full rounded-md font-mono text-sm sm:max-w-[160px]"
          />
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-4 border-t border-border pt-4">
          <span className="min-w-0">
            <span className="block font-medium text-foreground">Allow non-expiring API keys</span>
            <span className="block text-[11px] text-muted-foreground">
              When disabled, all new API keys must expire within 1 year.
            </span>
          </span>
          <input
            type="checkbox"
            checked={allowNever}
            onChange={(e) => setAllowNever(e.target.checked)}
            className="size-4 shrink-0 accent-foreground"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between gap-4 border-t border-border pt-4">
          <span className="min-w-0">
            <span className="block font-medium text-foreground">Require HTTPS for webhooks</span>
            <span className="block text-[11px] text-muted-foreground">
              Private, loopback, and internal network addresses are always blocked.
            </span>
          </span>
          <input
            type="checkbox"
            checked={requireHttps}
            onChange={(e) => setRequireHttps(e.target.checked)}
            className="size-4 shrink-0 accent-foreground"
          />
        </label>

        <div className="border-t border-border pt-4">
          <Button
            size="sm"
            className="h-8 w-full rounded-md px-4 text-xs sm:w-auto"
            disabled={!schemaReady || mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            Save settings
          </Button>
        </div>
      </div>
    </div>
  );
}
