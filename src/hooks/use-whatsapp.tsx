import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Socket } from "socket.io-client";

import { getRelayAccess } from "@/lib/relay.functions";
import {
  parseSnapshot,
  RelayError,
  relayRequest,
  type ConnectionSnapshot,
} from "@/lib/whatsapp-api";

const ACCESS_KEY = ["relay-access"];
// Tickets last an hour; a new one is fetched well before the old one runs out.
const ACCESS_FRESH_MS = 45 * 60 * 1000;
const STATUS_CACHE_KEY = "relay:wa-snapshot-v1";

type Phase = "loading" | "unconfigured" | "unreachable" | "rejected" | "ready";

interface WhatsAppContextValue {
  /** Whether the link service is set up and answering. */
  phase: Phase;
  snapshot: ConnectionSnapshot | null;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  sendMessage: (jid: string, text: string) => Promise<string | null>;
  sendMedia: (
    jid: string,
    media: {
      type: "image" | "audio" | "document";
      data: string;
      mimeType: string;
      fileName?: string;
      caption?: string;
    },
  ) => Promise<string | null>;
  startChat: (phone: string) => Promise<string>;
  refreshContact: (jid: string) => Promise<void>;
}

const WhatsAppContext = createContext<WhatsAppContextValue | null>(null);

function readJid(value: unknown): string | null {
  if (typeof value !== "object" || value === null || !("jid" in value)) return null;
  return typeof value.jid === "string" ? value.jid : null;
}

function readMessageId(value: unknown): string | null {
  if (typeof value !== "object" || value === null) return null;
  if ("id" in value && typeof value.id === "string" && value.id.trim()) return value.id;
  if ("messageId" in value && typeof value.messageId === "string" && value.messageId.trim()) {
    return value.messageId;
  }
  return null;
}

function readCachedSnapshot(): ConnectionSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(STATUS_CACHE_KEY);
    if (!raw) return null;
    const parsed = parseSnapshot(JSON.parse(raw));
    // Only reuse stable linked states so expired/QR screens always verify live.
    if (parsed && (parsed.status === "connected" || parsed.status === "reconnecting")) {
      return { ...parsed, qr: null };
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedSnapshot(next: ConnectionSnapshot | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!next || next.status === "not_connected" || next.status === "auth_expired") {
      window.sessionStorage.removeItem(STATUS_CACHE_KEY);
      return;
    }
    // Never cache QR codes — only non-secret connection status metadata.
    window.sessionStorage.setItem(STATUS_CACHE_KEY, JSON.stringify({ ...next, qr: null }));
  } catch {
    // Ignore storage quota/privacy mode failures.
  }
}

export function WhatsAppProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const fetchAccess = useServerFn(getRelayAccess);
  const [snapshot, setSnapshot] = useState<ConnectionSnapshot | null>(() => readCachedSnapshot());
  const [reachable, setReachable] = useState<boolean | null>(() =>
    readCachedSnapshot() ? true : null,
  );
  // The service answered but refused this app's pass: the shared keys differ.
  const [rejected, setRejected] = useState(false);

  const updateSnapshot = useCallback((next: ConnectionSnapshot) => {
    setSnapshot(next);
    writeCachedSnapshot(next);
  }, []);

  const access = useQuery({
    queryKey: ACCESS_KEY,
    queryFn: () => fetchAccess(),
    staleTime: ACCESS_FRESH_MS,
    gcTime: ACCESS_FRESH_MS,
    refetchInterval: ACCESS_FRESH_MS,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchOnMount: false,
  });
  const url = access.data?.url ?? null;

  const getAccess = useCallback(
    async (fresh = false) => {
      if (fresh) await queryClient.invalidateQueries({ queryKey: ACCESS_KEY });
      const current = await queryClient.fetchQuery({
        queryKey: ACCESS_KEY,
        queryFn: () => fetchAccess(),
        staleTime: ACCESS_FRESH_MS,
      });
      if (!current.url || !current.ticket) {
        throw new RelayError("unconfigured", "The WhatsApp link service isn't set up yet.");
      }
      return { url: current.url, ticket: current.ticket };
    },
    [fetchAccess, queryClient],
  );

  const call = useCallback(
    async (path: string, body?: Record<string, string>) => {
      try {
        const result = await relayRequest(await getAccess(), path, body);
        setReachable(true);
        setRejected(false);
        return result;
      } catch (error) {
        if (error instanceof RelayError && error.code === "unauthorized") {
          try {
            const result = await relayRequest(await getAccess(true), path, body);
            setRejected(false);
            return result;
          } catch (retryError) {
            if (retryError instanceof RelayError && retryError.code === "unauthorized")
              setRejected(true);
            throw retryError;
          }
        }
        if (error instanceof RelayError && error.code === "unreachable") setReachable(false);
        throw error;
      }
    },
    [getAccess],
  );

  // Live updates: connection status, QR codes and "something changed" nudges for the inbox.
  useEffect(() => {
    if (!url) return;
    let socket: Socket | null = null;
    let cancelled = false;
    let timer: number | null = null;
    let retriedWithFreshPass = false;

    const refreshInbox = () => {
      if (timer !== null) return;
      timer = window.setTimeout(() => {
        timer = null;
        void queryClient.invalidateQueries({ queryKey: ["conversations"] });
        void queryClient.invalidateQueries({ queryKey: ["messages"] });
        void queryClient.invalidateQueries({ queryKey: ["otp-messages"] });
      }, 300);
    };

    void import("socket.io-client").then(({ io }) => {
      if (cancelled) return;
      socket = io(url, {
        auth: (send) => {
          getAccess()
            .then((current) => send({ token: current.ticket }))
            .catch(() => send({}));
        },
      });
      socket.on("status", (payload: unknown) => {
        const parsed = parseSnapshot(payload);
        if (parsed) {
          updateSnapshot(parsed);
          setReachable(true);
        }
      });
      socket.on("messages", refreshInbox);
      socket.on("conversations", refreshInbox);
      socket.on("connect", () => {
        setReachable(true);
        setRejected(false);
        retriedWithFreshPass = false;
        refreshInbox();
      });
      socket.on("connect_error", (error) => {
        if (error.message !== "unauthorized") {
          setReachable(false);
          return;
        }
        // A refused pass is not retried automatically: try once with a new one, then say so.
        if (retriedWithFreshPass) {
          setRejected(true);
          return;
        }
        retriedWithFreshPass = true;
        getAccess(true)
          .then(() => {
            if (!cancelled) socket?.connect();
          })
          .catch(() => setRejected(true));
      });
    });

    return () => {
      cancelled = true;
      socket?.disconnect();
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [url, getAccess, queryClient, updateSnapshot]);

  const value = useMemo<WhatsAppContextValue>(() => {
    const applySnapshot = (result: unknown) => {
      const next = parseSnapshot(result);
      if (next) updateSnapshot(next);
    };
    let phase: Phase = "ready";
    if (access.isError) phase = "unreachable";
    else if (access.data && !access.data.configured) phase = "unconfigured";
    else if (rejected) phase = "rejected";
    else if (reachable === false) phase = "unreachable";
    else if (snapshot) phase = "ready";
    else if (access.isPending) phase = "loading";
    else phase = "loading";

    return {
      phase,
      snapshot,
      connect: async () => applySnapshot(await call("/api/whatsapp/connect", {})),
      disconnect: async () => applySnapshot(await call("/api/whatsapp/disconnect", {})),
      sendMessage: async (jid, text) => {
        const res = await call("/api/whatsapp/send-message", { jid, text });
        return readMessageId(res);
      },
      sendMedia: async (jid, media) => {
        const res = await call("/api/whatsapp/send-message", { jid, ...media });
        return readMessageId(res);
      },
      startChat: async (phone) => {
        const jid = readJid(await call("/api/whatsapp/start-chat", { phone }));
        if (!jid) throw new RelayError("server_error", "Something went wrong. Please try again.");
        return jid;
      },
      refreshContact: async (jid) => {
        await call("/api/whatsapp/refresh-contact", { jid });
      },
    };
  }, [
    access.isPending,
    access.isError,
    access.data,
    reachable,
    rejected,
    snapshot,
    call,
    updateSnapshot,
  ]);

  return <WhatsAppContext.Provider value={value}>{children}</WhatsAppContext.Provider>;
}

export function useWhatsApp(): WhatsAppContextValue {
  const value = useContext(WhatsAppContext);
  if (!value) throw new Error("useWhatsApp must be used inside WhatsAppProvider");
  return value;
}
