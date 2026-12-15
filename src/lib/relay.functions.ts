import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface RelayAccess {
  /** False until the WhatsApp link service's address and shared key are saved in the app. */
  configured: boolean;
  url: string | null;
  ticket: string | null;
  expiresAt: number | null;
}

/** Gives the signed-in user the link service's address and a one-hour ticket that proves who they are. */
export const getRelayAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<RelayAccess> => {
    const url = process.env["WHATSAPP_SERVICE_URL"]?.trim().replace(/\/+$/, "");
    const secret = process.env["WHATSAPP_SERVICE_SECRET"]?.trim();
    if (!url || !secret || !/^https?:\/\//.test(url)) {
      return { configured: false, url: null, ticket: null, expiresAt: null };
    }
    const { createTicket } = await import("./relay-signing.server");
    const { ticket, expiresAt } = createTicket(context.userId, secret, Date.now());
    return { configured: true, url, ticket, expiresAt };
  });
