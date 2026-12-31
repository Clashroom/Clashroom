# Environment configuration

Use the [installation guide](./Installation_Guide.md) to generate local files with unique keys. This reference distinguishes **template values** from **runtime defaults**. Some optional settings are read by code even though they are absent from the templates.

## Which file controls what?

| Location | Scope |
|---|---|
| [Backend/.env.example](./Backend/.env.example) → `Backend/.env` | Private server settings. Prisma CLI and the Next.js API should use the same database. |
| `Backend/.env.development.local` | Optional development overrides. Do not split database URLs or key sets across files. |
| [Frontend/.env.example](./Frontend/.env.example) → `Frontend/.env` | Public Vite configuration. Treat **every** `VITE_*` value as readable by the browser. |
| Shell running a script | Process overrides, test ports and standalone Python service options. A Python command does not automatically read Next.js environment files. |

Next.js checks the process environment, `.env.<mode>.local`, `.env.local` (except test), `.env.<mode>`, then `.env`. Prisma CLI does not use this full Next.js override chain. Vite inherits shell settings and reads mode-specific files ahead of generic ones. Restart both dev servers after changes; rebuild the frontend to change compiled values. The Ollama preflight calls `loadEnvConfig` without the development argument: keep shared model settings in `Backend/.env` or the shell so both preflight and API see them.

## Browser and network

| Setting | Value and effect |
|---|---|
| `VITE_APP_MODE=local` | API enabled only on a loopback Vite **development** host. A non-loopback host or built local-mode SPA falls back to preview. |
| `VITE_APP_MODE=preview` | Standalone browser data. `global` also selects preview. No login or persistence assurance. |
| `VITE_APP_MODE=connected` | Explicit API access for a built or LAN client. Set before building. This does not enable production demo accounts. |
| `VITE_API_BASE_URL=/api` | Browser request prefix. Keep relative to send same-origin cookies; trailing slashes are removed. |
| `VITE_API_PROXY_TARGET=http://127.0.0.1:3001` | Vite proxy destination, **without** `/api`. Development proxy: local or connected. Vite preview proxy: connected only. |

Example: browser `localhost:5173/api/health` → Vite → `127.0.0.1:3001/api/health`. Keep the same browser hostname for sign-in and tracking. For deployed builds, serve the SPA and reverse-proxy `/api` on the same HTTPS origin. Preserve the external host and port in a trusted `X-Forwarded-Host`; overwrite untrusted forwarded headers. The [middleware](./Backend/src/middleware.ts) rejects a supplied mismatched Origin on writes. An absolute cross-origin API URL alone does not configure CORS or cookies.

## Database, identity and private storage

| Backend variable | Configuration |
|---|---|
| `DATABASE_URL` | PostgreSQL URI: `postgresql://USER:ENCODED_PASSWORD@127.0.0.1:5432/loksahay?schema=public`. Use a dedicated database and schema owner. |
| `LOCAL_PGDATA`, `LOCAL_PG_CTL` | Leave **unset** for an OS service or container. Optional `predev` helper for an existing user-owned cluster only. Requires literal host `127.0.0.1`; uses the URL port and `pg_ctl` on PATH unless overridden. Does not initialize a cluster. |
| `AUTH_JWT_SECRET` | At least 32 characters, not a `replace-with-` value. Signs sessions and keys citizen identifier digests. Changing it can also break account matching. |
| `LOK_DATA_KEY` | 32 random bytes encoded as **64 hex characters**. Encrypts data including evidence, callback numbers and private workflow fields. |
| `LOK_AUDIT_KEY` | Independent 64-hex key for audit integrity. |
| `LOK_RECEIPT_KEY` | Independent 64-hex key for private case grants. |
| `LOK_ATTACHMENT_STORAGE_PATH` | Defaults to `Backend/data/attachments`. Use a private, persistent, writable directory supporting hard links. Relative paths resolve against the backend working directory. Never put the bucket under a public web root. |
| `PRESIDIO_PYTHON` | Optional absolute interpreter path. Default: repo-root `.venv/Scripts/python.exe` on Windows or `.venv/bin/python` elsewhere. The worker needs [privacy dependencies](./Backend/scripts/privacy/requirements.txt). |

To generate **one** value for a new key, run locally and keep the result private:

```sh
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

Repeat separately for each key. Never paste outputs into a repository, screenshot, trace or support ticket. [Protection keys](./Backend/src/lib/dataProtection.ts) may be derived from the JWT secret when absent in development only. Non-empty invalid placeholders still fail. Production requires all three explicit protection keys. Back up keys securely apart from data, and retain the matching key versions. Changing a key is not a data migration.

## Demo authentication and routing

| Backend setting | Behavior |
|---|---|
| `DEMO_AUTH_ENABLED=true` | Permits seeded staff login outside production. Set `false` to disable. Citizen OTP is separately development-only. |
| `SENSITIVE_REVIEWER_IDS` | Comma-separated staff IDs. Unset in local demo → `REV-NANDED-01`. Explicitly blank → no restricted desk access. No production default. |
| `AUTO_ROUTING_ENABLED=false`, `MANUAL_APPROVAL_ENABLED=true` | Default manual routing. Set **both** to `true` and `false` respectively to allow eligible routine assignments. Missing owners, privacy gates or policy review can still prevent assignment. No automatic closure. |
| `DUPLICATE_WINDOW_DAYS=14` | Positive whole days for incident matching. |
| `RECURRENCE_WINDOW_DAYS=90` | Recurrence analysis, 1–365 days; invalid values fall back to 90. |
| `CIVIC_PULSE_MIN_HOTSPOT=3` | Minimum incident count for a public hotspot; separate from the seven-day reporting window. |
| `CCID_DEMO_ENABLED` | Synthetic complainant profiles are available outside production. Leave unset in production. The `CCID_OPERATIONAL_ENABLED` helper is not an operational identity integration. |

Demo staff sessions last one hour, citizen sessions 30 days. The `loksahay_session` cookie is shared by roles on one host; use different browser profiles for concurrent actors. The separate `loksahay_private_case` grant lasts 15 minutes under `/api`. OTP challenges expire after five minutes, five incorrect attempts, successful use or replacement. Unlinked demo OTPs appear only in the backend terminal. Do not use real identifiers.

## Local inference

| Setting | Template or fallback |
|---|---|
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434`. Use loopback; health, safety and embedding checks restrict the host. |
| `CHAT_MODEL`, `SAFETY_MODEL` | `qwen3.5:2b` and `llama-guard3:1b`. Pull the exact tags. The [road verifier](./Backend/src/lib/roadVision.ts) independently requests `qwen3.5:2b`. |
| `EMBEDDING_PROVIDER` | `auto`, `ollama`, `fallback` (lexical multilingual) or `disabled` (phrase-only). Optional; see [embeddings](./Backend/src/lib/embeddings.ts). |
| `EMBEDDING_MODEL`, `EMBEDDING_MODEL_REVISION`, `EMBEDDING_DIMENSION` | Optional installed tag, revision metadata (default `ollama-local`) and dimension metadata. Match the actual model. A changed model may require re-indexing; see [backfill](./Backend/scripts/backfill-vectors.cjs). |
| `INDIC_TRANSCRIBE_DIR` | Exact extracted FP16 directory. Default health check path: `Backend/models/indic-transcribe-core-fp16`. An explicit path avoids differences between health and auto-discovery. |
| `ASR_EXECUTION_PROVIDER`, `ASR_PYTHON` | Template `cpu`; `auto` or `cuda` tries the optional Python NVIDIA worker with CPU fallback. `dml` is also accepted. Interpreter defaults to the root virtual environment. |
| `ASR_PRELOAD`, `ASR_DEFAULT_LANG` | Template `true` and `auto`. Use `false` to defer loading. Language: `auto`, `en`, `hi` or `mr`. |
| `ASR_CHUNK_SECONDS`, `ASR_MAX_NEW_TOKENS` | Defaults 25 and 256; bounded to 5–30 seconds and 32–512 tokens. |
| `FFMPEG_PATH` | Optional path to an existing FFmpeg executable for audio conversion. |

Chat and speech use local implementations; setting cloud keys alone does not replace them. Rain triage separately contacts Open-Meteo using taluka centre coordinates. No weather key is required. An unavailable forecast leaves standard risk scoring in place.

## Postal OCR

`OCR_PROVIDER=indicocr`, `OCR_BASE_URL=http://127.0.0.1:8008`, `OCR_MODEL=ai4bharat/indicocr` and `OCR_LANG_HINT=auto` are the template settings. Hints also accept `en`, `hi`, `mr`. `disabled` disables extraction. The provided Windows service uses its own local GGUF files; the model label does not download them. Shell controls: `OCR_HOST` (default `127.0.0.1`), `OCR_PORT` (8008), `INDICOCR_LLAMA_PORT` (8018); `OCR_PYTHON` selects the interpreter for the PowerShell launcher. Match the base URL after a port change. Keep this unauthenticated service private.

[Provider adapters](./Backend/src/lib/ocrProvider.ts) also support `ollama-vision` and `openai-compatible-vision`. Set the corresponding base URL and model explicitly when switching away from the template. `OCR_API_KEY` is server-only; the compatible adapter can fall back to `OPENAI_API_KEY` and `OPENAI_BASE_URL`. `tesseract` and `paddleocr` require a compatible HTTP service at `/v1/ocr/extract`, not just a local executable. External OCR can transmit original scans; use only approved endpoints and synthetic letters in demos.

## Tracing and diagnostics

The backend template turns tracing on; the first-run guide turns it off. `NEXT_TELEMETRY_DISABLED=1` controls Next.js telemetry separately.

| Setting | Meaning |
|---|---|
| `OBSERVABILITY_ENABLED`, `OBSERVABILITY_PROVIDER` | Set `true` with `phoenix` or `console` to enable; `false` or provider `disabled` to stop. |
| `OBSERVABILITY_PROJECT`, `OTEL_SERVICE_NAME` | Defaults `lok-sahay` and `lok-sahay-nextjs`. |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`, `OTEL_EXPORTER_OTLP_TRACES_PROTOCOL` | Phoenix accepts `http://127.0.0.1:6006/v1/traces` with `http/protobuf`. The validator requires that literal IPv4 loopback host and path; port can vary. |
| `OBSERVABILITY_SAMPLE_RATE`, `OBSERVABILITY_DEBUG` | Fraction 0–1 (default 1); debug logging defaults off. |
| `OBSERVABILITY_HASH_KEY` | Independent 32+ character key for stable pseudonyms. Without one the process uses an ephemeral key. |
| `OBSERVABILITY_CAPTURE_CONTENT`, `OBSERVABILITY_TEST_TOKEN` | Keep `false` and blank. Synthetic capture requires explicit enablement, an independent 32+ character matching token and an allowlisted literal. |

The [Windows offline tools](./Backend/scripts/observability/) use Node 24 x64, CPython 3.13 x64 and matching npm, source and lockfile versions. Prepare with `prepare-offline-bundle.ps1 -Bundle <new-directory>` on the connected machine. Verify the checksum digest independently and use `install-offline.ps1 -Bundle <directory> -ChecksumDigest <trusted-digest>` on the matching target. This also stages app dependencies. Start and stop the managed collector with `start-phoenix.ps1` and `stop-phoenix.ps1`. The separate Python pins are in [offline requirements](./Backend/offline/requirements.txt). Avoid `-Expose` on untrusted networks.

For diagnostics, `GET /api/health/ready` returns public capability flags. An administrator can use `GET /api/admin/health?refresh=1` for service status, retrieval mode and guidance. Reports are cached for 20 seconds; forced refreshes are spaced at least five seconds apart.

## Notifications and webhooks

Start with empty `N8N_WEBHOOK_URL` and `N8N_HMAC_SECRET`, `WHATSAPP_LOCAL_UPDATES=false` and blank WhatsApp credentials. Keep the API running for background deliveries. Inbox reads are per account; failed webhooks do not erase the underlying event.

### Receiver setup

Set these server-only variables in `Backend/.env.development.local` for development, or in the server environment for deployment. Restart after changes.

- Leave `N8N_WEBHOOK_URL` empty for inbox only. Set it to `mock` for the signed development-only loopback receiver, or set the complete endpoint URL for n8n or another receiver. Use HTTPS except on loopback. Redirects are refused.
- Generate a separate `N8N_HMAC_SECRET` using `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. Use the same secret string on the receiver. Do not use the JWT secret, commit the value, or put it in Vite.
- Mock delivery does not send SMS or email. An external receiver must implement any downstream channel. Run `npm run test:portal` only against local test data with a mock or disabled endpoint; the tests submit synthetic events.

**Live policy lab:** use mock actions only, with WhatsApp disconnected and external endpoints disabled. The [worker](./Backend/src/lib/webhooks.ts) blocks non-mock webhook delivery outside V1. The development mock can include the effective department’s `mockWebhookId`.

The external worker payload contains only `notificationId`, `attemptId`, `event`, `occurredAt` and `departmentId` (nullable). No names, phone numbers, complaint text, ticket IDs or files are sent. Deduplicate on the stable `Idempotency-Key` (notification ID). Verify `X-LokSahay-Signature` as lowercase hex HMAC-SHA256 over the exact UTF-8 string `<X-LokSahay-Timestamp>.<raw JSON body>`, using Unix seconds and a five-minute freshness window.

Return 2xx for synchronous success, or 202 and POST a signed receipt to `/api/internal/n8n/events` within 60 seconds using the same signing rules and a fresh timestamp. The receipt body is `{"notificationId":"<uuid>","attemptId":"<uuid>","status":"delivered"}` or use status `failed`. Repeated receipts cannot change a completed attempt. Stale attempt IDs are rejected.

Requests time out after 8 seconds. Failed requests retry after 5, 30 and 120 seconds; missing receipts or interrupted workers are reclaimed after a 60-second lease. Delivery is at least once, not ordered. A failed webhook never removes an inbox entry. Disabled entries are not sent retroactively.

### WhatsApp OTP with Baileys (local demo)

1. In [Backend](./Backend), stop the usual dev server first. On a fresh checkout run `npm ci` and `npx prisma migrate deploy`. On Windows with the existing offline Phoenix bundle, run **`npm run dev:whatsapp:phoenix`** (equivalent to [start-app.ps1](./Backend/scripts/observability/start-app.ps1) with `-Phoenix -WhatsApp`). It starts or reuses IndicOCR and Phoenix and starts the WhatsApp backend on port 3001. Use `npm run dev:whatsapp` for Baileys alone. Keep the frontend running as usual. This launcher sets `WHATSAPP_PROVIDER=baileys`. WhatsApp needs internet but no Meta credentials, paid provider or public webhook.

   **IndicOCR:** The combined command uses the project Python virtual environment (or `OCR_PYTHON`) and [IndicOCR server](./Backend/scripts/ocr/indicocr_server.py) with models in `Backend/models/indicocr`. Stop any manually started localhost-only OCR instance first. The launcher prints the LAN docs URL (`http://<PC-IP>:8008/docs`); check `/health` or POST an image to `/v1/ocr/extract`. Set `OCR_PORT` in the shell to change the port. The OCR API is unauthenticated: use a trusted LAN only. The internal model port 8018 stays on loopback. OCR runs in the background and is reused on restart.
2. Use a spare WhatsApp **sender** account. On that phone open **Linked devices > Link a device** and scan the backend terminal QR. Wait for the connected message. Baileys is unofficial; WhatsApp can restrict accounts. Keep the QR and the linked-device session in `~/.lok-sahay/whatsapp` private. Use one server at a time.
3. Sign in with a fictional demo ID and the initial terminal OTP. In **Citizen Profile > WhatsApp notifications**, connect and send the prefilled message from a **different**, recipient WhatsApp account. Wait for the profile to show **Connected**. Sign out and request another code for the same ID.
4. For both OTPs and new grievance notifications, set `WHATSAPP_LOCAL_UPDATES=true` in the backend development environment before pairing. Existing OTP-only links must disconnect and reconnect to opt in. Baileys mirrors only new, non-sensitive citizen inbox events across policy versions, without complaint text. Linked accounts never fall back to terminal OTPs on a failed send. Disconnect in the citizen profile before returning to ordinary local OTPs. Revoke the sender session in WhatsApp's Linked devices when finished. After revocation, move the old session directory aside with the server stopped before pairing a fresh device.
5. In [Phoenix](http://localhost:6006), open **lok-sahay** and look for `otp-request`, its `whatsapp-otp-send` child for linked accounts, and `otp-verify`. These traces show latency and outcomes, never codes, contact details, chat contents, session IDs or user IDs. A successful send means the sender accepted the request, not that the recipient read it.
6. The WhatsApp notification worker starts with the development backend, independently of deadline checks and webhooks. It waits for the sender, polls every three seconds and retries failed sends up to five total attempts. Check `data.whatsappWorker` on [backend readiness](http://localhost:3001/api/health/ready) and `whatsapp-notification-send` in Phoenix. Restart the backend after changing worker settings.

### Meta WhatsApp (alternative, development only)

- Optional Meta WhatsApp Cloud API (development only): run `npx prisma migrate deploy` and `npm run db:generate` in [Backend](./Backend), then restart the API. Previous bot links are removed, not converted. Without WhatsApp configuration, unlinked accounts continue to use terminal OTPs.
- Copy the WhatsApp settings from [the example](./Backend/.env.example) to the ignored backend `.env.development.local`, never Vite. Set `WHATSAPP_NUMBER` to the business number with country code (digits only), `WHATSAPP_PHONE_NUMBER_ID` to its separate Meta ID, `WHATSAPP_ACCESS_TOKEN` to the messaging token, `WHATSAPP_APP_SECRET` to the Meta app secret, and `WHATSAPP_VERIFY_TOKEN` to a random verification token. Set `WHATSAPP_LANGUAGE` to the approved template locale.
- For OTPs, set `WHATSAPP_OTP_TEMPLATE` to the approved Authentication template name with a copy-code button and five-minute expiry (default language `en_US`). Leave `WHATSAPP_UPDATE_TEMPLATE` blank for OTPs only.
- Optional grievance alerts require an approved Utility template with four positional body parameters, e.g. "Lok Sahay case {{1}}: {{2}} Current status: {{3}}. Department: {{4}}." Adding its name later does not subscribe existing OTP-only users. They must disconnect and reconnect to opt in.
- Expose only `/api/whatsapp/webhook` via public HTTPS to port 3001. Configure that callback and the matching verification token in Meta, subscribe to `messages`, and subscribe the app to your WhatsApp Business Account. In **Citizen Profile > WhatsApp notifications**, connect and send the prefilled message. The single-use link expires in one hour. Disconnect from the same profile.
- Only new, non-sensitive citizen inbox events on policy V1 are mirrored. No complaint text or personal identifiers are included in template parameters. The number is encrypted at rest. API acceptance is not proof of delivery. Linked OTPs never go to the outbox, model or terminal; a failed API request invalidates the code. These are demo login codes, not government OTPs.
