# Lok Sahay · लोक सहाय

*Aapli Samasya • Aamcha Prayas — आपली समस्या • आमचा प्रयास*

Lok Sahay is a municipal grievance portal for the Nanded district demo. Citizens can describe an issue in English, Hindi or Marathi, follow its progress and confirm a repair or dispute it. Officers review reports, coordinate across departments and document work. Administrators can change the active routing rules and inspect the effects on open cases.

**This is a prototype.** Use synthetic data only. Terminal OTPs, seeded staff and synthetic identity-disclosure profiles are demonstrations, not UIDAI verification or production authentication.

| Start here | What you’ll find |
|---|---|
| [Installation guide](./Installation_Guide.md) | Frontend preview, full local setup, migrations, optional services and troubleshooting |
| [Requirements](./Requirements.txt) | System prerequisites and pip entry point for the privacy worker |
| [Environment configuration](./Environment_Configuration.md) | Settings by component, key handling, model paths, tracing and delivery |
| [Test cases · PDF](./Test_Cases.pdf) | Manual and automated checks with prerequisites, steps and expected results |
| [Sample test data](./Sample_Test_Data/README.md) | Synthetic payloads, evidence, policy expectations, smoke runner and results sheet |
| [Demo staff](./DEMO_STAFF.md) · [Benchmark](./TESTING.md) | Role examples and a historical anonymous API benchmark, not a signed-in test report |

## Quick start

**UI only** (Node.js 24 LTS, from the repository root):

```sh
cd Frontend
npm ci
# macOS / Linux
VITE_APP_MODE=preview npm run dev
```

On PowerShell use `$env:VITE_APP_MODE='preview'; npm run dev` for the last line. Open the URL Vite prints. The preview uses browser data, not the live API. Start a fresh shell before switching to local mode.

**Connected development** requires [one-time setup](./Installation_Guide.md#2-prepare-the-local-portal): create an isolated PostgreSQL database, generate private keys, install the Python screening worker and Ollama models, install both apps, migrate and seed staff. Then run these commands from the root in separate terminals:

```sh
npm --prefix Backend run dev -- --hostname 127.0.0.1
npm --prefix Frontend run dev -- --port 5173 --strictPort
```

Open [the portal](http://localhost:5173), then run `node Sample_Test_Data/smoke.mjs` in a third terminal. Expect 16 checks. [Readiness](http://localhost:5173/api/health/ready) can be `DEGRADED` while manual filing works. Verify `data.capabilities.manualFiling` rather than relying on liveness alone.

## Try one case

1. **Citizen:** sign in with synthetic ID `000000000001` and the six-digit code printed by the backend. In [intake](http://localhost:5173/intake) report the leaking water pipe from the `water` sample. Select Nanded → Itwara, C003. Save the ticket ID.
2. **Water desk:** in another browser profile sign in as `OFF-NANDED-01` with password `demo`. Review the ticket, request clarification if needed, and record the repair. Under V1, C003 routes to D002 with a three-day service window and HIGH minimum priority.
3. **Citizen:** open [the tracker](http://localhost:5173/tracker). An officer’s resolution is not closure. Confirm the repair, give feedback or dispute the outcome.
4. **Private alternative:** a protected filing is not linked to the citizen dashboard. Keep both its ticket ID and one-time-displayed private receipt. An ID alone provides only a limited view. The restricted reviewer is `REV-NANDED-01`, not the general administrator.

## How the portal works

```mermaid
flowchart LR
  UI["React portal"] -->|"/api"| API["Next.js route handlers"]
  API --> P["Privacy screening"]
  P -->|screened| R["Active policy and routing"]
  P -->|unavailable| Stop["Retry without filing"]
  R --> Desk["Department or restricted reviewer"]
  Desk --> Result["Officer resolution"]
  Result -->|confirmed| Closed["Citizen closure"]
  Result -->|disputed| Review["Escalation review"]
  Review --> Desk
  API --> DB[("PostgreSQL")]
  API --> Files["Private encrypted attachments"]
```

- **Intake:** local speech recognition can supply text. Ollama assists with questions and classification. The server checks the selected category, taluka, priority floor and active policy independently of model output.
- **Staff:** ordinary cases are scoped by department and assignment. Parallel work grants temporary access, not ownership. Restricted cases stay outside routine queues. A routing loop can require admin intervention.
- **Evidence:** C001 road repairs require a current Good photo check. Other categories may require a work note or distinct before/after photos. Changing road evidence invalidates its previous check.
- **Accountability:** citizen and staff inboxes follow access scope. The postal desk records scanned letters and tracks OCR separately. The CCID demonstration uses synthetic profiles, senior-officer requests, admin review and single-use, time-limited disclosure.
- **Public updates:** Civic Pulse shows published alerts and seven-day hotspot counts. It is separate from a citizen’s private cases and the officer workspace.

## Project map

| Component | Implementation |
|---|---|
| [Frontend](./Frontend/) | React 19, Vite 8, TypeScript 7, Tailwind CSS 4. [Routes](./Frontend/src/App.tsx), [mode selection](./Frontend/src/config/siteConfig.ts), [proxy](./Frontend/vite.config.ts). |
| [Backend](./Backend/) | Next.js 16 App Router on Node, TypeScript 5, Zod. [API handlers](./Backend/src/app/api/), [access middleware](./Backend/src/middleware.ts), [domain logic](./Backend/src/lib/). |
| [Persistence](./Backend/prisma/) | PostgreSQL via Prisma 6, [schema](./Backend/prisma/schema.prisma), migrations and [demo seed](./Backend/prisma/seed.mjs). pgvector is optional. |
| [Policy datasets](./Backend/datasets/) | Original master and history, replacement snapshots, invalid masters and independent evaluation examples. |
| [Scripts](./Backend/scripts/) | Tests, demos, maintenance, local Python helpers and tracing tools. |

## API map

Paths below include the `/api` prefix. Send JSON unless noted. Retain HttpOnly cookies between requests; never put a private receipt in a URL. See the [route implementations](./Backend/src/app/api/) for full payloads and method-specific permissions.

| Purpose | Requests |
|---|---|
| Health and directories | `GET /api/health`, `/api/health/ready`, `/api/categories?taluka=Nanded&include=departments`, `/api/locations`, `/api/public/civic-pulse` |
| Sessions | `POST /api/citizen/otp/request` and `/api/citizen/otp/verify`; `POST /api/auth/login`, `/api/auth/logout`; `GET /api/auth/me` |
| Intake | `POST /api/chat`, `GET/POST /api/asr` (multipart audio), `POST /api/grievances/prepare`, `POST /api/grievances` (JSON or multipart) |
| Tracking | `GET /api/track?id=…`, `POST/DELETE /api/track/receipt`, `GET /api/citizen/grievances`, `POST /api/grievances/action` |
| Staff | `GET/PATCH /api/officer/workspace`, `GET /api/officer/memory?id=…`, `GET/POST /api/officer/attachment`, `POST /api/officer/road-check` |
| Operations | `GET /api/admin/health`, `GET/POST /api/admin/policy`, `GET/POST /api/postal/items`, `GET /api/officer/ccid/lookup?grievanceId=…` |
| Notifications | `GET/PATCH /api/notifications`, `POST /api/callbacks`, `GET /api/admin/callbacks`, `POST /api/internal/n8n/events` |

The admin action agent is **paused**: its UI route is commented out and authorized POSTs to the endpoint return 404. Use the regular review, policy and case screens.

## HackFusion 4.0: live policy demo

The [organizer instructions](Backend/datasets/README.txt) specify independent policy checks, not model training. The 800 original mock reports remain archive evidence. The three sets of 8,000 examples never become search documents, tickets or work orders. The original guide plus [specialist phrases](Backend/src/lib/specialistPhrases.ts) support English, Hindi and Marathi retrieval; routing uses confirmed category and taluka, not generated text.

On a fresh development setup, from `Backend` run `npx prisma migrate deploy`, `npm run db:generate`, then `npm run db:seed-staff` to add missing mock desks without reseeding cases. Use the normal development servers.

Use mock actions only. Leave WhatsApp disconnected, and leave the webhook off or set it to the signed local mock. Start with the three original V1 CSVs: the category master, department directory and 800-row history. The application includes three private categories in addition to the original 30. The [sample policy checks](./Sample_Test_Data/README.md#live-policy-lab) cover a fixed-date comparison and independent NEW and OPEN examples.

1. On V1, keep a C001 pothole ticket open in Nanded. Record its ID, submission date, owner and deadline. **Admin → Policy Viewer** shows the oldest routine open C001 in Nanded and two fixed-date previews. The live ticket uses its own submission timestamp, not the preview date.
2. Activate V2. Repeat it to check idempotency. Try the four invalid V3 masters individually: duplicate key (row 52), unknown department (9), unknown field (8), unsafe closure (18). The importer substitutes one file in memory; V2 stays active.
3. Activate V3, then V4. Watch the same reference, duty desk, deadlines, questions and log. Hadgaon adds local review in V2 even though C001 in Nanded stays routine. Existing privacy and staff gates may independently require review.
4. Use the citizen tracker to complete outstanding fields. V3+ requires the specified resolution evidence; resolution is not citizen-confirmed closure. The 12/6-hour V4 windows below are for C001, not global defaults.

| C001 Nanded, filed 29 Dec 2026 | Department | Due | Additional required answers | Escalation hours |
|---|---|---|---|---|
| V1 | D001 | 3 Jan 2027 | None | 24 / 12 |
| V2 | D021 | 2 Jan 2027 | Landmark | 24 / 12 |
| V3 | D021 | 31 Dec 2026 | Landmark, access blocked | 24 / 12 |
| V4 | D021 | 1 Jan 2027 | Landmark, access blocked, days seen | 12 / 6 |

Only one policy is active at a time. You can select V2, V3, or V4 directly, including returning to an earlier replacement snapshot. V1 is the initial state and cannot be reactivated after switching; use a disposable database. Each activation replaces the four policy files together without importing the other versions or any example cases. Rechecking the active version makes no changes. Open reports whose category is absent from the selected snapshot keep their reference, history, deadline, and privacy protections; they require human classification before resolution. Resolved and closed reports are not changed.

To rehearse without changing the active policy, run `npm run demo:policy` in `Backend` (transaction rolled back, external screening and inference stubbed). `npm run test:policy` checks all 24,000 examples and verifies that switching only reads the selected configuration files. The app's private C031–C033 extensions use separate P031–P033 IDs under replacement snapshots so existing protected reports cannot be routed to the new specialist categories. V4's protected C060 handles new retaliation reports.

## Rain-aware SLA triage

A newly blocked drain can need attention before its deadline is close. Lok Sahay checks [Open-Meteo](https://open-meteo.com/) at the town centre of each affected Nanded taluka. For blocked drains, flooding, sewer overflow, collapsed culverts and drain backflow, **5 mm over six hours or 2 mm in any one hour** adds 45 risk points (capped at 100). Officers see the forecast, HIGH risk and a dispatch recommendation. This is a local triage rule, not a flood warning. It does not change official priority, deadlines or breach status.

The free non-commercial API needs no key. Forecasts are cached for 15 minutes per taluka per server process. No complaint text, addresses or citizen coordinates are sent. Missing forecasts fall back to standard scoring. Run the offline checks from the backend with `node --test scripts/rain-risk.test.cjs`.

## Notifications and escalation

The signed-in bell refreshes when opened, when the tab becomes visible and every 20 seconds while visible. It uses the selected portal language. Citizens see their own non-protected filings, and staff see cases within their current access scope. Information requests notify the citizen; replies notify the authorized desk. Both sides can read the entire conversation on the case. Opening an item marks it read for that account only. Admins can also see helpdesk requests, filter failed deliveries and retry them from the bell.

New filings, routing and classification updates, reassignments, resolutions, reopening, closure, feedback, incident changes and callback requests create entries transactionally. Every minute the worker checks unresolved cases at 50%, 80% and 100% of their current service window. After downtime only the highest applicable stage is recorded, once per ticket, window and stage.

### Reopening and escalation demo

With the local database migrated, [demo staff](./DEMO_STAFF.md) seeded and both development servers running, run `npm run demo:escalation` from [Backend](./Backend). The demo uses temporary tickets and a simulated time passed only to the selected ticket's deadline check. It verifies both handoffs, concurrent retries, a critical dispute and the senior intervention flag, then removes its fixtures.

- The filing citizen can dispute a resolved or closed grievance from the tracker or dashboard. The ID, submission time, evidence and timeline stay intact.
- Each ordinary dispute or missed deadline advances the current owner one level (duty officer → supervisor → senior officer). The new timer uses the policy’s escalation hours, not the original category SLA. A senior-level dispute or breach requires human intervention; no further automatic reassignment occurs while held.
- High or critical priority alone does not require admin approval. A citizen can explicitly report an unresolved case to the admin after a previous reopening has been reviewed. Protected filings stay on the restricted reviewer desk.

For delivery setup, see [notifications and webhooks](./Environment_Configuration.md#notifications-and-webhooks). Leave external integrations off when using the test fixtures.

## Verification

From [Backend](./Backend/), after `npm ci`, run the isolated checks. They do not require a running portal. Leave `ROAD_LIVE` unset for the mocked road tests; the real-model comparison is opt-in.

```sh
node --test scripts/phase1-security.test.cjs scripts/attachment-storage.test.cjs scripts/live-policy.test.cjs scripts/rain-risk.test.cjs scripts/intake-chat.test.cjs scripts/road-demo/check.test.cjs scripts/observability/tracing.test.cjs
```

Use an **isolated migrated database** for the following. Run suites separately, with fresh fixtures. They write records; do not use a real or shared dataset.

| Backend command | Conditions and purpose |
|---|---|
| `npm run demo:policy` | Seeded V1 database; transaction rollback, no UI required. |
| `node --test scripts/phase2-suite.test.cjs` or `node --test scripts/phase3-suite.test.cjs` | Database-backed retrieval, grouping, alerts, lifecycle and permissions. These suites mock the privacy worker. |
| `npm run test:portal` | Both dev servers, same database, staff and keys as the test process, screening available, manual routing, V1, no live receiver. |
| `npm run test:agent` | Separate V1 run with automatic routing, safety model, signed mock webhook, seeded staff and both servers. Includes simulated messaging and a check that the action agent remains disabled. |

The integration scripts default to `localhost:5173`; use `PORTAL_TEST_PORT` for another port. A skipped live-model test is not a live-service pass. Use the [execution sheet](./Sample_Test_Data/run_log.csv) to record actual results.

## Links & Team

- **Team**: **Clashroom**
- **Portal Hub**: [https://linktr.ee/loksahay](https://linktr.ee/loksahay)
- **GitHub Repository**: [https://github.com/Clashroom/Lok-Sahay](https://github.com/Clashroom/Lok-Sahay)

---

## References

- **Multilingual Intake**: AI4Bharat / Bodhan AI Indic-Transcribe Core; Javed et al., *Towards Building ASR Systems for the Next Billion Users* (AAAI 2022).
- **Case Memory & Retrieval**: Lewis et al., *Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks* (2020); `pgvector` documentation.
- **Guardrails & Security**: OWASP Top 10 for LLM Applications; Digital Personal Data Protection Act (DPDP Act, 2023); CPGRAMS.
