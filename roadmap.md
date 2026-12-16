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

## AI assistant
- Done: "Draft a reply with AI" in the message box (reads the open conversation plus the user's instructions; nothing is sent until the user presses Send).
- Open, waits on the main project (a draft can't change the database): assign a conversation to the AI so it replies automatically. Needs saved per-conversation settings (assigned on/off, standing instructions), a record of AI-sent replies, and the ingest route to answer new incoming messages through the link service.
- Open, waits on the same database change: AI nudges. The owner chose both kinds: a WhatsApp follow-up to contacts who go quiet, and an inbox flag on chats that need the owner. Needs a schedule and a saved quiet period.
- Done ahead of the database change: the link service accepts signed automatic sends from the app (`/api/internal/send-message`, 10 a minute per user), and the reply and nudge rules are written and tested. Not wired to anything yet; the Railway service needs a redeploy to get the new route.
- Not checked: the draft button on screen while signed in (no test account available to the agent).
