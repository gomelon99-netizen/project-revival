import { createMiddleware } from "@tanstack/react-start";

import { supabase } from "@/integrations/supabase/client";

// Registered as a global functionMiddleware in src/start.ts so every server function
// call carries the signed-in user's token; the server verifies it.
export const attachSupabaseAuth = createMiddleware({ type: "function" }).client(
  async ({ next }) => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    return next({ headers: token ? { Authorization: `Bearer ${token}` } : {} });
  },
);
