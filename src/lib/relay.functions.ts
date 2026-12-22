import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface RelayAccess {
  /** False until the WhatsApp link service's address and shared key are saved in the app. */
  configured: boolean;
  url: string | null;
  ticket: string | null;
  expiresAt: number | null;
}

/** Gives the signed-in user the link service's address and a one-hour ticket for their active workspace. */
export const getRelayAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<RelayAccess> => {
    const url = process.env["WHATSAPP_SERVICE_URL"]?.trim().replace(/\/+$/, "");
    const secret = process.env["WHATSAPP_SERVICE_SECRET"]?.trim();
    if (!url || !secret || !/^https?:\/\//.test(url)) {
      return { configured: false, url: null, ticket: null, expiresAt: null };
    }
    let ticketOwnerId = context.userId;
    try {
      const { resolveWorkspaceContext } = await import("./team/workspace.server");
      const ws = await resolveWorkspaceContext(context.userId, context.claims["email"]);
      if (ws.schemaReady && ws.workspaceOwnerId) {
        ticketOwnerId = ws.workspaceOwnerId;
      }
    } catch {
      // Fallback to own workspace if team lookup fails or schema is not set up yet.
    }
    const { createTicket } = await import("./relay-signing.server");
    const { ticket, expiresAt } = createTicket(ticketOwnerId, secret, Date.now());
    return { configured: true, url, ticket, expiresAt };
  });
