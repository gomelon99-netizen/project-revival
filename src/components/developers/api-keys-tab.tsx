import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, KeyRound, Loader2, Plus, RefreshCw, ShieldAlert, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  createApiKey,
  ensureDefaultApiKey,
  getCopyableApiKey,
  regenerateApiKey,
  revokeApiKey,
} from "@/lib/developer/portal.functions";
import { fetchApiKeysDirect, fetchConnectedNumbersDirect } from "@/lib/developer/queries";
import { API_SCOPE_GROUPS } from "@/lib/developer/types";
import { cn } from "@/lib/utils";

export function ApiKeysTab({
  schemaReady,
  onSchemaMissing,
}: {
  schemaReady: boolean;
  onSchemaMissing?: (missing: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const createKeyFn = useServerFn(createApiKey);
  const revokeKeyFn = useServerFn(revokeApiKey);
  const regenKeyFn = useServerFn(regenerateApiKey);

  const [createOpen, setCreateOpen] = useState(false);
  const [revealKey, setRevealKey] = useState<{ name: string; rawKey: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyingKeyId, setCopyingKeyId] = useState<string | null>(null);
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [environment, setEnvironment] = useState<"live" | "test">("live");
  const [expiry, setExpiry] = useState<"30d" | "90d" | "180d" | "365d" | "never">("90d");
  const [selectedScopes, setSelectedScopes] = useState<Set<string>>(
    () => new Set(["messages.send", "messages.read", "business.read", "otp.send", "sandbox.send"]),
  );
  const [selectedNumbers, setSelectedNumbers] = useState<Set<string>>(() => new Set());
  const autoProvisionedRef = useRef(false);

  const keysQuery = useQuery({
    queryKey: ["dev-api-keys"],
    queryFn: async () => {
      const res = await fetchApiKeysDirect();
      onSchemaMissing?.(!res.schemaReady);
      return res;
    },
  });

  useEffect(() => {
    if (
      autoProvisionedRef.current ||
      !schemaReady ||
      !keysQuery.data?.schemaReady ||
      keysQuery.data.keys.length > 0
    ) {
      return;
    }
    autoProvisionedRef.current = true;
    void ensureDefaultApiKey()
      .then((res) => {
        if (res.keyId && res.rawKey) {
          queryClient.setQueryData(["dev-key-secret", res.keyId], res.rawKey);
        }
        if (res.created && res.rawKey && res.keyName) {
          setRevealKey({ name: res.keyName, rawKey: res.rawKey });
          void queryClient.invalidateQueries({ queryKey: ["dev-api-keys"] });
          void queryClient.invalidateQueries({ queryKey: ["dev-overview"] });
          void queryClient.invalidateQueries({ queryKey: ["dev-default-key"] });
        }
      })
      .catch(() => {
        autoProvisionedRef.current = false;
      });
  }, [schemaReady, keysQuery.data, queryClient]);

  const numbersQuery = useQuery({
    queryKey: ["dev-numbers"],
    queryFn: fetchConnectedNumbersDirect,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createKeyFn({
        data: {
          name: name.trim(),
          description: description.trim(),
          environment,
          expiry,
          scopes: [...selectedScopes],
          allowedSessionIds: selectedNumbers.size > 0 ? [...selectedNumbers] : null,
        },
      }),
    onSuccess: (res) => {
      queryClient.setQueryData(["dev-key-secret", res.key.id], res.rawKey);
      setCreateOpen(false);
      setRevealKey({ name: res.key.name, rawKey: res.rawKey });
      setName("");
      setDescription("");
      setSelectedNumbers(new Set());
      void queryClient.invalidateQueries({ queryKey: ["dev-api-keys"] });
      void queryClient.invalidateQueries({ queryKey: ["dev-overview"] });
      void queryClient.invalidateQueries({ queryKey: ["dev-default-key"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not create API key."),
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => revokeKeyFn({ data: { id } }),
    onSuccess: (_res, id) => {
      queryClient.removeQueries({ queryKey: ["dev-key-secret", id] });
      toast.success("API key revoked.");
      void queryClient.invalidateQueries({ queryKey: ["dev-api-keys"] });
      void queryClient.invalidateQueries({ queryKey: ["dev-overview"] });
      void queryClient.invalidateQueries({ queryKey: ["dev-default-key"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not revoke key."),
  });

  const regenMutation = useMutation({
    mutationFn: async (item: { id: string; name: string }) => {
      const res = await regenKeyFn({ data: { id: item.id } });
      return { id: item.id, name: item.name, rawKey: res.rawKey };
    },
    onSuccess: (res) => {
      queryClient.setQueryData(["dev-key-secret", res.id], res.rawKey);
      setRevealKey({ name: res.name, rawKey: res.rawKey });
      void queryClient.invalidateQueries({ queryKey: ["dev-api-keys"] });
      void queryClient.invalidateQueries({ queryKey: ["dev-default-key"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not regenerate key."),
  });

  const toggleScope = (scope: string) => {
    setSelectedScopes((prev) => {
      const next = new Set(prev);
      if (next.has(scope)) next.delete(scope);
      else next.add(scope);
      return next;
    });
  };

  const toggleNumber = (id: string) => {
    setSelectedNumbers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const copySecret = async () => {
    if (!revealKey) return;
    await navigator.clipboard.writeText(revealKey.rawKey);
    setCopied(true);
    toast.success("API key copied to clipboard.");
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleCopyRowKey = async (k: { id: string; name: string; status: string }) => {
    if (k.status !== "active") {
      toast.error("Revoked keys cannot be copied. Click Regenerate to issue a new active key.");
      return;
    }
    const cached = queryClient.getQueryData<string>(["dev-key-secret", k.id]);
    if (cached) {
      await navigator.clipboard.writeText(cached);
      setCopiedKeyId(k.id);
      toast.success(`${k.name} copied to clipboard.`);
      window.setTimeout(() => setCopiedKeyId((prev) => (prev === k.id ? null : prev)), 1800);
      return;
    }
    setCopyingKeyId(k.id);
    try {
      const res = await getCopyableApiKey({ data: { id: k.id } });
      if (res.ok) {
        queryClient.setQueryData(["dev-key-secret", k.id], res.rawKey);
        await navigator.clipboard.writeText(res.rawKey);
        setCopiedKeyId(k.id);
        toast.success(`${k.name} copied to clipboard.`);
        window.setTimeout(() => setCopiedKeyId((prev) => (prev === k.id ? null : prev)), 1800);
      } else if (res.reason === "legacy_unencrypted") {
        toast.error(
          "This older key cannot be copied directly — click Regenerate once to issue a copyable key.",
        );
      } else {
        toast.error("Could not copy this API key.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not copy API key.");
    } finally {
      setCopyingKeyId(null);
    }
  };

  const keys = keysQuery.data?.keys ?? [];

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
            API Keys
          </h2>
          <p className="text-[11px] text-muted-foreground sm:text-xs">
            Use the copy button on any active key, or rotate and revoke keys at any time.
          </p>
        </div>
        <Button
          size="sm"
          className="h-8 w-fit rounded-md px-3 text-xs"
          disabled={!schemaReady}
          onClick={() => setCreateOpen(true)}
        >
          <Plus className="size-3.5" /> Create API key
        </Button>
      </div>

      {keys.length === 0 ? (
        <div className="flex flex-col items-center rounded-lg border border-border bg-card px-4 py-10 text-center sm:px-6 sm:py-12">
          <KeyRound className="mb-2 size-6 text-muted-foreground" />
          <p className="text-sm font-medium text-foreground">No API keys yet</p>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            Generate a scoped API key to send messages, read conversations, and invoke your AI agent
            from external software.
          </p>
          <Button
            size="sm"
            className="mt-4 h-8 rounded-md px-3 text-xs"
            disabled={!schemaReady}
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="size-3.5" /> Create your first key
          </Button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          {/* Mobile compact cards */}
          <div className="divide-y divide-border sm:hidden">
            {keys.map((k) => (
              <div key={k.id} className="space-y-2 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">{k.name}</p>
                    {k.description && (
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">
                        {k.description}
                      </p>
                    )}
                    <p className="mt-1 font-mono text-[10.5px] text-foreground">{k.keyPrefix}•••</p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] capitalize",
                      k.status === "active"
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                        : "bg-destructive/10 text-destructive",
                    )}
                  >
                    {k.status}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[10.5px] text-muted-foreground">
                  <span>
                    {k.scopes.length} scope{k.scopes.length === 1 ? "" : "s"} · Last:{" "}
                    {k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleDateString() : "Never"}
                  </span>
                  <div className="inline-flex items-center gap-1">
                    {k.status === "active" && (
                      <Button
                        variant="outline"
                        size="sm"
                        title="Copy API key"
                        aria-label={`Copy ${k.name}`}
                        className="h-7 rounded-md px-2 text-[11px]"
                        disabled={copyingKeyId === k.id}
                        onClick={() => void handleCopyRowKey(k)}
                      >
                        {copyingKeyId === k.id ? (
                          <Loader2 className="size-3 animate-spin" />
                        ) : copiedKeyId === k.id ? (
                          <Check className="size-3 text-emerald-600" />
                        ) : (
                          <Copy className="size-3" />
                        )}
                        {copiedKeyId === k.id ? "Copied" : "Copy"}
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      title="Regenerate key"
                      aria-label={`Regenerate ${k.name}`}
                      className="size-7 rounded-md"
                      disabled={regenMutation.isPending}
                      onClick={() => regenMutation.mutate({ id: k.id, name: k.name })}
                    >
                      <RefreshCw className="size-3.5" />
                    </Button>
                    {k.status === "active" && (
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Revoke key"
                        aria-label={`Revoke ${k.name}`}
                        className="size-7 rounded-md text-destructive hover:text-destructive"
                        disabled={revokeMutation.isPending}
                        onClick={() => revokeMutation.mutate(k.id)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-border bg-secondary/40 text-[11px] font-medium text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5">Name</th>
                  <th className="px-4 py-2.5">Prefix</th>
                  <th className="px-4 py-2.5">Scopes</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Last used</th>
                  <th className="px-4 py-2.5">Expires</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {keys.map((k) => (
                  <tr key={k.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{k.name}</p>
                      {k.description && (
                        <p className="truncate text-[11px] text-muted-foreground">
                          {k.description}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-foreground">
                      {k.keyPrefix}•••
                    </td>
                    <td className="px-4 py-3 text-[11px] text-muted-foreground">
                      {k.scopes.length} scope{k.scopes.length === 1 ? "" : "s"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 font-mono text-[10.5px] capitalize",
                          k.status === "active"
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            : "bg-destructive/10 text-destructive",
                        )}
                      >
                        {k.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleDateString() : "Never"}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {k.expiresAt ? new Date(k.expiresAt).toLocaleDateString() : "Never"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {k.status === "active" && (
                          <Button
                            variant="outline"
                            size="sm"
                            title="Copy API key"
                            aria-label={`Copy ${k.name}`}
                            className="h-7 rounded-md px-2 text-xs"
                            disabled={copyingKeyId === k.id}
                            onClick={() => void handleCopyRowKey(k)}
                          >
                            {copyingKeyId === k.id ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : copiedKeyId === k.id ? (
                              <Check className="size-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="size-3.5" />
                            )}
                            {copiedKeyId === k.id ? "Copied" : "Copy"}
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Regenerate key"
                          aria-label={`Regenerate ${k.name}`}
                          className="h-7 rounded-md px-2 text-xs"
                          disabled={regenMutation.isPending}
                          onClick={() => regenMutation.mutate({ id: k.id, name: k.name })}
                        >
                          <RefreshCw className="size-3.5" />
                        </Button>
                        {k.status === "active" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            title="Revoke key"
                            aria-label={`Revoke ${k.name}`}
                            className="h-7 rounded-md px-2 text-xs text-destructive hover:text-destructive"
                            disabled={revokeMutation.isPending}
                            onClick={() => revokeMutation.mutate(k.id)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Key Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="flex max-h-[90dvh] w-[calc(100vw-1.5rem)] flex-col gap-0 overflow-hidden p-0 sm:w-full sm:max-w-xl">
          <DialogHeader className="border-b border-border px-4 py-3 text-left sm:px-5 sm:py-4">
            <DialogTitle className="text-sm font-semibold sm:text-base">Create API key</DialogTitle>
            <DialogDescription className="text-[11px] sm:text-xs">
              Grant only the permissions and WhatsApp lines this application needs.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3.5 sm:px-5 sm:py-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="key-name" className="text-xs">
                  Key name
                </Label>
                <Input
                  id="key-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Shopify order alerts"
                  className="h-9 rounded-md text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="key-env" className="text-xs">
                  Environment
                </Label>
                <select
                  id="key-env"
                  value={environment}
                  onChange={(e) => setEnvironment(e.target.value as "live" | "test")}
                  className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-sm"
                >
                  <option value="live">Live (cc_live_)</option>
                  <option value="test">Test (cc_test_)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="key-desc" className="text-xs">
                Description (optional)
              </Label>
              <Textarea
                id="key-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Used by backend checkout webhook"
                className="rounded-md text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="key-expiry" className="text-xs">
                Expiration
              </Label>
              <select
                id="key-expiry"
                value={expiry}
                onChange={(e) => setExpiry(e.target.value as typeof expiry)}
                className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-sm"
              >
                <option value="30d">30 days</option>
                <option value="90d">90 days</option>
                <option value="180d">180 days</option>
                <option value="365d">1 year</option>
                <option value="never">No expiration</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Connected WhatsApp numbers (optional restriction)</Label>
              {(numbersQuery.data ?? []).length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No WhatsApp numbers connected yet. Key will apply to future connected lines.
                </p>
              ) : (
                <div className="space-y-1 rounded-md border border-border p-2.5">
                  {(numbersQuery.data ?? []).map((num) => (
                    <label
                      key={num.id}
                      className="flex cursor-pointer items-center gap-2 text-xs text-foreground"
                    >
                      <input
                        type="checkbox"
                        checked={selectedNumbers.has(num.id)}
                        onChange={() => toggleNumber(num.id)}
                        className="size-3.5 accent-foreground"
                      />
                      <span>{num.connectionName}</span>
                      <span className="font-mono text-[10.5px] text-muted-foreground">
                        ({num.status})
                      </span>
                    </label>
                  ))}
                  <p className="pt-1 text-[11px] text-muted-foreground">
                    Leave all unchecked to allow every connected number on your account.
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <Label className="text-xs">
                Permissions / scopes ({selectedScopes.size} selected)
              </Label>
              <div className="grid gap-3 sm:grid-cols-2">
                {API_SCOPE_GROUPS.map((group) => (
                  <div key={group.group} className="rounded-md border border-border p-3">
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {group.group}
                    </p>
                    <div className="space-y-2">
                      {group.scopes.map((scope) => (
                        <label
                          key={scope.id}
                          className="flex cursor-pointer items-start gap-2 text-xs"
                        >
                          <input
                            type="checkbox"
                            checked={selectedScopes.has(scope.id)}
                            onChange={() => toggleScope(scope.id)}
                            className="mt-0.5 size-3.5 shrink-0 accent-foreground"
                          />
                          <span>
                            <span className="block font-mono text-[11px] font-medium text-foreground">
                              {scope.id}
                            </span>
                            <span className="block text-[10.5px] text-muted-foreground">
                              {scope.description}
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter className="grid grid-cols-2 gap-2 border-t border-border px-4 py-3 sm:flex sm:flex-row sm:justify-end sm:space-x-0 sm:px-5">
            <Button
              variant="outline"
              size="sm"
              className="h-8 rounded-md px-3 text-xs"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              className="h-8 rounded-md px-4 text-xs"
              disabled={!name.trim() || selectedScopes.size === 0 || createMutation.isPending}
              onClick={() => createMutation.mutate()}
            >
              Generate key
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* One-time reveal dialog */}
      <Dialog open={Boolean(revealKey)} onOpenChange={(open) => !open && setRevealKey(null)}>
        <DialogContent className="w-[calc(100vw-1.5rem)] p-4 sm:w-full sm:max-w-lg sm:p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-semibold">
              <ShieldAlert className="size-4" /> Save your API key now
            </DialogTitle>
            <DialogDescription className="text-xs">
              Copy and store <strong>{revealKey?.name}</strong> in your server environment
              variables. You can also copy active keys later from the API Keys list.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2 rounded-md border border-border bg-secondary/50 p-3">
            <code className="min-w-0 flex-1 break-all font-mono text-xs text-foreground">
              {revealKey?.rawKey}
            </code>
            <Button
              size="sm"
              variant="outline"
              className="h-8 shrink-0 rounded-md px-2.5 text-xs"
              onClick={() => void copySecret()}
            >
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          <DialogFooter>
            <Button
              size="sm"
              className="h-8 rounded-md px-4 text-xs"
              onClick={() => setRevealKey(null)}
            >
              I've saved it
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
