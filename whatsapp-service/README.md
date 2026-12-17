# Relay WhatsApp link service

The always-on part of Relay. It keeps each user's WhatsApp linked (like WhatsApp Web does),
receives and sends messages, and reports everything to the Relay app, which stores it.

It must run somewhere that never sleeps and keeps its disk between restarts.

## What it needs

| Setting                  | What to put                                                                                                                                             |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `APP_URL`                | The address of your published Relay app, without a trailing slash                                                                                       |
| `SERVICE_SECRET`         | A random key of 32+ characters. Save the same value in the Relay app as `WHATSAPP_SERVICE_SECRET`                                                       |
| `SESSION_ENCRYPTION_KEY` | Any random value of at least 32 characters (64 hexadecimal characters are used as the key directly). Keep it safe: without it saved links can't be read |
| `DATA_DIR`               | A folder on a persistent disk (default `/data`)                                                                                                         |

Generate the two keys on any computer:

```
openssl rand -hex 32   # use once for SERVICE_SECRET
openssl rand -hex 32   # use again for SESSION_ENCRYPTION_KEY
```

## Deploying on Railway (simplest)

1. Connect this project to GitHub from Lovable, then in Railway choose **New project → Deploy from GitHub repo**.
2. In the service's **Settings**, set **Root Directory** to `whatsapp-service`. Railway builds the included `Dockerfile`.
3. Under **Variables**, add `APP_URL`, `SERVICE_SECRET` and `SESSION_ENCRYPTION_KEY`.
4. Add a **Volume** mounted at `/data`.
5. Under **Networking**, generate a public domain and set the port to `8787`.
6. In the Relay app's secrets, save `WHATSAPP_SERVICE_URL` (the Railway address, starting with `https://`)
   and `WHATSAPP_SERVICE_SECRET` (the same value as `SERVICE_SECRET`), then publish the app.

Any host that runs a Docker image with a persistent disk works the same way (Fly.io, a VPS, …).

## Running locally

```
npm install
cp .env.example .env   # fill it in, set DATA_DIR=./data
node --env-file=.env node_modules/.bin/tsx src/index.ts
```

## How it stays safe

- Every request and live connection must carry a one-hour ticket the Relay app signs for the signed-in user.
  A ticket only ever gives access to that user's own WhatsApp link.
- Each user's WhatsApp login is stored in its own folder, encrypted with AES-256-GCM using a key derived
  per user. It is never sent to the browser or the app, and never written to logs.
- Data sent to the app is signed, so the app accepts it only from this service.
- Sending is limited to 20 messages a minute per user. There is no bulk or scheduled sending.

## API

All routes need `Authorization: Bearer <ticket>`.

| Route                                | Purpose                                                   |
| ------------------------------------ | --------------------------------------------------------- |
| `POST /api/whatsapp/connect`         | Start linking (or resume a saved link)                    |
| `GET /api/whatsapp/status`           | Current state, including the QR code while one is waiting |
| `GET /api/whatsapp/connection-info`  | State, phone number, last connected time                  |
| `POST /api/whatsapp/send-message`    | Text: `{ jid, text }`; media: `{ jid, type: "image"       | "audio" | "document", data: base64, mimeType, fileName?, caption? }` |
| `POST /api/whatsapp/start-chat`      | `{ phone }` → checks the number is on WhatsApp            |
| `POST /api/whatsapp/refresh-contact` | `{ jid }` → refresh name and picture                      |
| `POST /api/whatsapp/disconnect`      | Unlink and delete the saved login                         |

Conversations and messages are read by the dashboard straight from the app's database, where
access rules limit each person to their own rows.

Media uploads are validated by type and limited to 6 MB in the dashboard (8 MB encoded request
guard on the bridge). Small inbound media is included as a bounded data URL so the inbox can show
image previews, play voice notes, and download documents. Larger inbound media remains available
as a WhatsApp message label without a preview.

Live updates use Socket.IO events: `status`, `messages`, `conversations`.
