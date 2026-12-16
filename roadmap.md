# Roadmap

- [x] Move the Relay app into this project on the user's own Supabase (tables, access rules, sign-in, inbox, settings)
- [x] WhatsApp link service folder (`whatsapp-service/`) carried over unchanged
- [ ] Waiting on user: turn on Google sign-in in their Supabase (provider + redirect addresses)
- [x] `WHATSAPP_SERVICE_URL` and `WHATSAPP_SERVICE_SECRET` saved; the app accepts signed data and refuses forged data
- [ ] Waiting on user: the Railway address answers "Application not found" — finish the Railway deploy (root directory `whatsapp-service`, port 8787, variables, volume at `/data`), then publish the app
- [ ] Waiting on user: exports of existing accounts and messages from the old project, if they want them moved
- [ ] Waiting on user: pair a real phone and confirm sending, receiving, restart recovery and disconnect
- [ ] After hosting: check the connected inbox, QR screen and chat window in the browser with real data

## Link service on Railway (waits on the owner)

- Add a Volume mounted at `/data`; without it every restart or redeploy drops the WhatsApp link and needs a new QR scan.
- Set Watch Paths to `whatsapp-service/**` so app-only changes pushed to GitHub don't restart the service.
- Not yet checked by the agent: sending a message from the inbox, and staying linked across a restart.

## AI agent

- Done: three operating modes (Autonomous, Hybrid, Copilot), Hybrid by default, switchable at any time without losing any saved setting. One engine, one policy layer (`src/lib/agent/policy.ts`).
- Done: AI Agent Settings page (Operating mode, Working hours, Knowledge base, Response personality, Escalation rules, Assignment rules, Follow-up rules, Permissions), stored per account in `ai_agent_settings`.
- Done: conversation-level controls in the chat header (AI handling, AI assisted, Human handling, Waiting for human, Resolved) that win over the account setting; per-chat instructions; hand back to AI or resolve.
- Done: AI autonomy permissions per action (answer questions, check stock, quotes, orders, payment confirmation, refunds, delivery promises): allowed, only when verified, ask a human, or blocked.
- Done: the ingest route answers live incoming texts after saving them, records every decision in `ai_replies`, sends through `sendThroughLinkService`, and re-opens a resolved chat when the contact writes again.
- Done: follow-up sweeps via `POST /api/public/cron/follow-ups` (needs `CRON_SECRET` and a schedule).
- Done: portable Supabase Edge Function `ai-agent` deployed; it calls OpenRouter with a Supabase-held key, so AI is not tied to Lovable.
- Done: Supabase SQL applied to project `udidetbpuxzveoyupiej` (tables `ai_agent_settings`, `ai_replies`, new conversation columns); `pg_cron` + `pg_net` installed, job `relay_follow_up_sweep` runs hourly at :15 and reads `relay_app_url` / `relay_cron_secret` from Vault (the secret is stored; the app URL is still missing).
- Waiting on user: save `CRON_SECRET` in the app's hosting secrets and `OPENROUTER_API_KEY` in Supabase Edge Function secrets (same value as the Vault secret) and give the agent the published app URL; Railway redeploy of `whatsapp-service` for `/api/internal/send-message`; GitHub push.
- Not checked by the agent: a real automatic reply end to end (needs a linked phone and the migration applied).
