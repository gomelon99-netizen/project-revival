<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Architecture

- The WhatsApp link runs in `whatsapp-service/` (Node, Baileys, Express, Socket.IO), deployed separately on an always-on host. Why: the app's own server is stateless and cannot hold a WhatsApp connection open. Never import from it in `src/`, and never add Baileys to the app.
- `whatsapp-service/` is its own npm package (`npm`, not `bun`); check it with `npm run typecheck` and `npm test` inside that folder. The root `bun run lint` covers it too.
- The app and the service trust each other through one shared key (`WHATSAPP_SERVICE_SECRET` in the app, `SERVICE_SECRET` in the service). The app signs one-hour user tickets (`src/lib/relay-signing.server.ts`); the service signs everything it posts to `/api/public/whatsapp/ingest`. Why: the service has no database credentials and needs none. Keep the two signing formats in step when either side changes.
- Only the ingest route writes WhatsApp data, through the `ingest_whatsapp_messages`, `apply_whatsapp_statuses` and `apply_whatsapp_contacts` database functions. Why: they make saving idempotent, so reconnects and history syncs never duplicate messages. The browser reads conversations and messages directly under row-level security and may only reset `unread_count`.
- WhatsApp login credentials live only on the service's disk, encrypted per user. Never store them in the database, the browser or logs.
- Connection status and QR codes come live from the service (Socket.IO); the `whatsapp_sessions` table is a record, not the source of truth for the UI.
- The address of the service reaches the browser through `getRelayAccess` (`WHATSAPP_SERVICE_URL` secret). Why: `.env` is generated and cannot hold it.
- The backend is the user's own Supabase project, not Lovable Cloud. Why: the user connected it. Schema changes go through the migration tool; there is no `drizzle/` folder.
- Google sign-in calls `supabase.auth.signInWithOAuth` directly. Why: the Lovable sign-in broker only serves Lovable Cloud. Never add `@lovable.dev/cloud-auth-js`.
- The bearer-token middleware for server functions is `src/lib/supabase-auth-attacher.ts`, registered in `src/start.ts`. Why: the generated Supabase folder has no attacher on this backend.
- AI calls go through the Supabase Edge Function `ai-agent` (`supabase/functions/ai-agent/index.ts`), which calls OpenRouter with its own Supabase secret. The app server adapter is `src/lib/ai-gateway-reply.server.ts`; it sends only prompts to the function. Why: the AI provider and key must remain independent of Lovable so the app can migrate hosts.
- One AI agent engine, three operating policies. `src/lib/agent/types.ts` holds the modes (Autonomous, Hybrid, Copilot; Hybrid is the default), handling states, actions, permission levels and `DEFAULT_SETTINGS`; `policy.ts` (`decidePolicy`, pure) turns the model's draft plus settings into send / suggest / ask-for-approval / escalate; `working-hours.ts`, `prompts.ts` and `incoming.ts` are pure and tested (`src/test/agent.test.ts`). Why: the rules must be testable without a model call.
- Account settings live in `ai_agent_settings` (one jsonb row per user, one section per card on the AI agent page: mode, personality, working hours, knowledge, escalation, assignment, follow-up, permissions). Per-chat overrides live on `conversations` (`handling`: default / ai / ai_assisted / human / waiting_human / resolved, `ai_instructions`, `assigned_to`, `sentiment`, `ai_summary`) and always win over the account. Each permission action is one of allowed, verified_only, human_approval or blocked; a missing key falls back to the default for that action.
- The ingest route answers live incoming texts through `answerIncoming` (`src/lib/agent/engine.server.ts`) after saving them, without delaying the response to the service. Each incoming message is claimed in `ai_replies` by a unique partial index so it is answered at most once; the row records what the agent decided (sent, suggested, awaiting_approval, escalated, dismissed). Suggestions and approval requests show up as cards in the chat; approving sends through `sendThroughLinkService`.
- Follow-ups (WhatsApp nudge to contacts who went quiet) run from `runFollowUpSweep` through `POST /api/public/cron/follow-ups`, protected by the `CRON_SECRET` header. Why: the app server has no scheduler; Supabase `pg_cron` + `pg_net` (or any cron service) calls it hourly.
- AI text never bypasses the policy: drafts in Copilot or Hybrid fill the message box or wait for approval, and only Autonomous or approved actions are sent to WhatsApp.
- Messages the app sends for an absent user (AI replies, nudges) go through `sendThroughLinkService` (`src/lib/relay-send.server.ts`) to the service's `/api/internal/send-message`, signed `app:<timestamp>.<body>` with the shared key. Why: no user ticket exists then. One attempt only, since a retry could send twice. Whether the AI may reply or nudge is decided by `src/lib/agent/policy.ts` and `working-hours.ts` (pure, tested).
