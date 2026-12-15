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
