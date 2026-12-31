# Synthetic test data

Use these fixtures only on an isolated **development** portal. They are requests, not a database dump. No real identities, live delivery credentials, OTPs, receipts or cookies are included. The phone-shaped value is only for validation: do not call it or enable external delivery. Start with a fresh V1 database, `npm run db:seed-staff`, manual approval, no linked WhatsApp accounts, and a healthy privacy worker. See [installation](../Installation_Guide.md) and [test cases](../Test_Cases.pdf).

## First check: no sign-in required

From the repository root with both dev servers running:

```sh
node Sample_Test_Data/smoke.mjs
# Or supply a different local origin:
node Sample_Test_Data/smoke.mjs http://127.0.0.1:3001
```

The [smoke runner](./smoke.mjs) uses Node's built-in fetch. It checks 16 anonymous responses, including invalid requests that must not create tickets, contacts or challenges. It rejects non-loopback targets and redirects, and exits nonzero on failure. An API-direct run does not test the Vite proxy. Expected client errors are successes **only** when the status matches.

## Fixture index

[requests.json](./requests.json) is a dictionary. Send **one named value** as a JSON object, not the whole file. Use UTF-8, `Content-Type: application/json` and the same local origin throughout. Preserve cookies separately for each actor.

| Key | POST under `/api/` | Expected on the baseline |
|---|---|---|
| `citizen`, `otherCitizen` | `citizen/otp/request` | 200, unlinked terminal OTP. Verify with the same object plus string `otp` at `citizen/otp/verify`. Keep leading zeros. |
| `invalidCitizen` | `citizen/otp/request` | 400, invalid length |
| `officer`, `wrongPassword` | `auth/login` | 200 for the seeded D002 officer; 401 for the incorrect password |
| `preview` | `grievances/prepare` | 200, changed text without raw phone or email, no ticket |
| `water` | `grievances` | Citizen required. 201, C003 → D002, HIGH despite submitted LOW. |
| `road` | `grievances` | Citizen required. 201, C001 → D001 on V1. Keep this case open for the policy tests. |
| `hindi`, `marathi` | `grievances` | Citizen required. 201, C008 → D003 and C009 → D005 respectively. |
| `protected`, `allegation` | `grievances` | 201 with a private receipt; V1 bribe allegation changes C003 to C031. Do not log the response. |
| `short`, `unknown`, `stale` | `grievances` | 400 for short text, 400 for unknown category, 409 for stale policy |
| `roadV4` | `grievances` | **Only on V4**: 201 with citizen cookie, C001 → D021. Expect 409 on V1. |
| `callback`, `invalidCallback` | `callbacks` | 201 with ID only; 400 for invalid phone |

### Worked example: terminal OTP and water case

Run from the repository root in PowerShell. This **creates** a synthetic citizen and ticket. Use a separate session variable for each role. Do not run with a real identity, linked number or external webhook.

```powershell
$api = 'http://localhost:5173/api'
$fixtures = Get-Content ./Sample_Test_Data/requests.json -Raw -Encoding UTF8 | ConvertFrom-Json
$json = 'application/json; charset=utf-8'
$login = $fixtures.citizen
Invoke-RestMethod "$api/citizen/otp/request" -Method Post -ContentType $json -Body ($login | ConvertTo-Json)
$verify = @{ aadhaar = $login.aadhaar; otp = (Read-Host 'Local code from the API terminal') }
$null = Invoke-RestMethod "$api/citizen/otp/verify" -Method Post -ContentType $json -Body ($verify | ConvertTo-Json) -SessionVariable citizenSession
$ticket = Invoke-RestMethod "$api/grievances" -Method Post -ContentType $json -Body ($fixtures.water | ConvertTo-Json) -WebSession $citizenSession
$ticket.data.grievance | Select-Object id, categoryId, departmentId, priority, status
```

[actions.json](./actions.json) contains ordered **individual** POST bodies for `/api/grievances/action`. Replace `<ticket-id>` with `data.grievance.id`. Use the officer session for `APPROVE_ROUTING`, `REQUEST_INFO` and `RESOLVE_CASE`. For `CITIZEN_REPLY_INFO` use the filing citizen and substitute the actual `data.grievance.info_requests[0].id` from the request response. Use that citizen for closure, rating and the optional final dispute. Repeat the reply before resolution to check 409. The tracker uses `grievance_id` and display statuses, not the create response's exact field names.

### Evidence and policy checks

- Attach [evidence.txt](./evidence.txt) to a test grievance. For multipart POST use `details` = serialized JSON and `files` = file parts. For a negative check, send the same text bytes under a `.jpg` filename without changing the original. Expect 400. Existing [before](../Backend/scripts/road-demo/before.jpg) and [after](../Backend/scripts/road-demo/after.jpg) images are synthetic road fixtures.
- [postal_letter.pdf](./postal_letter.pdf) is a one-page test letter. Use multipart field `pages` at `/api/postal/items` with a postal desk session. The 201 acknowledgement tests queueing, not OCR accuracy. For an image-only provider use the [PNG scan](./postal_letter.png).
- [policy.csv](./policy.csv) gives the **fixed-date** C001 Nanded results, not live due dates. Compare with `npm run demo:policy` from Backend. The [invalid V3 masters](../Backend/datasets/invalid_V3/) are already supplied. Never overwrite live datasets. Run real snapshot activations last: V1 cannot be reselected after switching.
- Copy [run_log.csv](./run_log.csv) for each run. Record the commit, environment, actual result, outcome and a sanitized evidence reference. Do not save raw private payloads. Mark unavailable dependencies as blocked, not passed. Dispose of the test database and its private bucket together after testing; do not reset a shared database.

## Live policy lab

Follow the [organizer instructions](../Backend/datasets/README.txt). Use **mock actions only**. Do not edit the supplied snapshots or load evaluation rows into history, the search index, the ticket database or an external model.

From the root after installing Backend dependencies:

```sh
node Sample_Test_Data/check-policy.cjs
npm --prefix Backend run test:policy
```

The [small checker](./check-policy.cjs) compares the four C001 rows in [policy.csv](./policy.csv) and 15 examples in [policy_examples.json](./policy_examples.json) with the application evaluator. Five examples per version were selected from the original evaluation CSVs by `test_id`. The JSON omits the complaint narrative, parses `answers_json` into `answers` and adds expected values from the CSV rules. Use the original files for full context.

The [full checker](../Backend/scripts/live-policy.test.cjs) independently calculates expectations from all 24,000 rows. **NEW** is a fresh intake. **OPEN** means a V1 report evaluated directly against the specified replacement, not a case passed through multiple versions. Use each row's own `submitted_on`; 2026-12-29 is the comparison date. Repeated text is not a duplicate test.

| Version | NEW | OPEN | Review | Protected | Follow-up | Due before 29 Dec 2026 |
|---|---:|---:|---:|---:|---:|---:|
| [V2](../Backend/datasets/V2/policy_cases.csv) | 5,990 | 2,010 | 3,602 | 2,200 | 2,417 | 1,341 |
| [V3](../Backend/datasets/V3/policy_cases.csv) | 6,410 | 1,590 | 4,190 | 2,720 | 4,020 | 1,067 |
| [V4](../Backend/datasets/V4/policy_cases.csv) | 6,660 | 1,340 | 4,210 | 2,801 | 4,094 | 949 |

Review, protection, follow-up and overdue counts overlap. These are rule evaluations, not production tickets, model accuracy or response-time measurements.

### How to check an example by hand

1. Read the **same version’s** four configuration files as UTF-8 CSV with BOM and named headers. Keep IDs as strings. Join `grievance_category_master.csv` by category, then `local_rules.csv` by exact category and taluka. An override replaces the department and calendar-day SLA. Use the effective department in `department_directory.csv` for the mock destination and duty desk.
2. Add the effective SLA to the original submission date. Either privacy flag requires identity protection and review. Auto-resolution disabled or a local review flag also requires review. A local False cannot weaken a master rule. Eligibility alone never means closure.
3. Look up each pipe-separated required field in `fields.csv`. Distinguish absent fields from supplied invalid values. Require trimmed nonempty text, actual JSON booleans, whole numbers within inclusive bounds and exact enum choices. For example, `district` joins the impact choices in V3; `affected_sites` narrows from 1–500 to 1–100 in V4. A follow-up must not lose the case or postpone urgent review.
4. V2 keeps original evidence rules. V3+ specifies a work note or paired photos. Check the separate C001 road verification gate too. Supervisor/senior timers default to 24/12 hours before V4; read the category-specific pair in V4. Count each dispute or missed deadline once and preserve prior deadlines.

For the separate **live** demonstration, follow LS-41 to LS-47 in [Test_Cases.pdf](../Test_Cases.pdf). Keep the original 800 history records available for retrieval. Record the same open reference, owner, submission date, deadline, outstanding questions, review decision and activation log after each switch. Recheck overdue open cases as well as a completed control. An already running escalation timer is distinct from the recomputed policy deadline.
