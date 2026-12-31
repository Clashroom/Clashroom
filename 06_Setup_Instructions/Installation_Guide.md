# Installing Lok Sahay

Choose **preview** to explore the interface, or **local portal** to create and track tickets in PostgreSQL. Both start with the same checkout. Commands assume a fresh clone; keep existing secrets and data when upgrading.

| Path | What you need | Success check |
|---|---|---|
| Browser preview | Git, Node.js 24 LTS with npm, modern browser | Home and intake load without a running API |
| Local portal | Above, PostgreSQL, Python, Ollama, two terminals | `/api/health/ready` returns 200 and `manualFiling: true` |
| Optional capabilities | Voice weights, OCR, tracing or messaging only as needed | Check each service separately below |

## 1. Get the project

Install [Git](https://git-scm.com/downloads) and [Node.js](https://nodejs.org/). Use Node **24 LTS**: Vite needs Node 20.19+ on 20.x or 22.12+, but seed and test scripts also use `node:module.registerHooks` (22.15+ on 22.x). There is no root npm workspace.

```sh
git clone https://github.com/Clashroom/Lok-Sahay.git
cd Lok-Sahay
node --version
npm --version
cd Frontend
npm ci
cd ..
```

Use `npm.cmd` / `npx.cmd` in Windows PowerShell if its execution policy blocks the npm PowerShell wrappers. The [requirements list](./Requirements.txt) is also an installable pip entry point, **not** an npm dependency file.

### Preview only — stop here if you do not need the API

From the root, run **one** of these commands. A temporary shell setting overrides any local Vite file.

```powershell
# PowerShell
$env:VITE_APP_MODE = 'preview'
npm --prefix Frontend run dev
```

```sh
# macOS / Linux
VITE_APP_MODE=preview npm --prefix Frontend run dev
```

Open the URL Vite prints (normally http://localhost:5173). This is simulated data, not a test of authentication, server permissions, delivery or persistence. Stop with Ctrl+C. Before continuing to local mode, start a new terminal or run `Remove-Item Env:VITE_APP_MODE` in the PowerShell session above.

## 2. Prepare the local portal

### Database

Install [PostgreSQL](https://www.postgresql.org/download/) with the command-line tools and start its service. PostgreSQL 16+ is recommended; the checked-in migrations also work on 18 without installing pgvector. Use an empty, disposable database for demos. With a local administrator (replace `postgres` as needed):

```sh
createuser -h 127.0.0.1 -U postgres --login --pwprompt loksahay_app
createdb -h 127.0.0.1 -U postgres --owner=loksahay_app loksahay
psql -h 127.0.0.1 -U loksahay_app -d loksahay -c "SELECT current_database(), current_user;"
```

If the commands are missing, add PostgreSQL's `bin` directory to PATH or create the login and database with the same owner in pgAdmin. Use a unique password and record it privately. If using a non-default port, add `-p PORT` to all three commands and update the URL below.

### Private settings

From the repo root, make **new** local files only. This cross-platform command generates four independent random values without printing them. It uses exclusive creation so it cannot replace existing secrets. It also disables optional tracing and ASR preloading for the first run.

```sh
node -e "const fs=require('node:fs'),c=require('node:crypto'); const s=fs.readFileSync('Backend/.env.example','utf8').replace(/^(AUTH_JWT_SECRET|LOK_(DATA|AUDIT|RECEIPT)_KEY)=.*/gm,(_,k)=>k+'='+c.randomBytes(32).toString('hex')).replace('OBSERVABILITY_ENABLED=true','OBSERVABILITY_ENABLED=false').replace('ASR_PRELOAD=true','ASR_PRELOAD=false'); fs.writeFileSync('Backend/.env',s,{flag:'wx'})"
node -e "const fs=require('node:fs'); fs.copyFileSync('Frontend/.env.example','Frontend/.env',fs.constants.COPYFILE_EXCL)"
```

If either reports `EEXIST`, review that file against the [configuration reference](./Environment_Configuration.md) instead of overwriting it. **Edit `Backend/.env` now**: replace the example `DATABASE_URL` with the actual login. Percent-encode special characters in the password (e.g. `@` becomes `%40`).

```dotenv
DATABASE_URL=postgresql://loksahay_app:YOUR_ENCODED_PASSWORD@127.0.0.1:5432/loksahay?schema=public
```

Keep `Frontend/.env` at `VITE_APP_MODE=local` and `VITE_API_BASE_URL=/api`. Leave messaging and webhook credentials blank. Do not commit either file.

### Privacy worker

Install [64-bit CPython 3.13](https://www.python.org/downloads/). From the root create **one** environment. The API starts the worker automatically over a private pipe, not an HTTP port.

```powershell
# Windows PowerShell
py -3.13 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r Requirements.txt
.\.venv\Scripts\python.exe -m pip check
```

```sh
# macOS / Linux
python3.13 -m venv .venv
.venv/bin/python -m pip install -r Requirements.txt
.venv/bin/python -m pip check
```

The download needs PyPI and GitHub access for the English spaCy model. If using another environment, set `PRESIDIO_PYTHON` to its absolute interpreter path. Do not skip screening: final submissions fail with 503 when it is unavailable.

### Local models

Install [Ollama](https://ollama.com/download) and start the app or `ollama serve` once. In another shell:

```sh
ollama pull qwen3.5:2b
ollama pull llama-guard3:1b
ollama list
```

The normal dev and production launchers warm the chat model **before** starting Next.js. A missing chat model can stop startup. An unavailable safety model warns and limits automation; it does not replace the privacy worker. CPU operation is possible; allow time for the first model load. Use the default tag for the C001 road-photo check, which requests it independently of the chat setting.

## 3. Install the API and initialize a demo

From the root:

```sh
cd Backend
npm ci
npx prisma migrate deploy
npm run db:generate
npm run db:seed-staff
npx prisma migrate status
cd ..
```

`npm ci` also runs Prisma generation on postinstall. The explicit generation step ensures the client matches the schema. Use `migrate deploy` to apply the repository's migrations; `npm run db:migrate` runs `migrate dev` for schema development, not ordinary setup. If npm reports blocked dependency install scripts, review the listed dependencies, especially FFmpeg and ONNX Runtime before testing voice. Do not globally allow all install scripts.

| Command in Backend | Effect on a demo database |
|---|---|
| `npm run db:seed-staff` | Adds missing mock accounts, skips existing IDs. No sample tickets. Recommended for reproducible tests. |
| `npm run db:seed` | Optional populated demo: upserts users **including password hashes** and seeds up to 80 history cases and associated demo state. Use only on a disposable database. |
| `npm run db:seed-alerts` | Optional Civic Pulse alert fixtures; not needed for filing. |
| `npm run demo:policy` | Rehearses policy changes in a transaction that rolls back. Use a migrated V1 demo with staff. |

## 4. Start and verify

Open two terminals at the repository root. Keep both running; stop each with Ctrl+C. The API is a long-lived Node process with background workers. Use loopback for this demo.

```sh
# Terminal A
cd Backend
npm run dev -- --hostname 127.0.0.1
```

```sh
# Terminal B
cd Frontend
npm run dev -- --port 5173 --strictPort
```

Open http://localhost:5173 and use that same host throughout the session. Vite forwards `/api` to http://127.0.0.1:3001. From a third terminal at the root:

```sh
node Sample_Test_Data/smoke.mjs
```

Expect **16/16** with the development API. The first health probe may take several seconds. A 200 at [liveness](http://localhost:5173/api/health) only proves the API responds. [Readiness](http://localhost:5173/api/health/ready) can report `DEGRADED` with HTTP 200 when optional services are absent. A 503 means the database or privacy worker needs attention.

1. Sign in as a citizen with the fictional twelve digits `000000000001`. Read the six-digit `[LOCAL OTP]` in terminal A, not in the browser response. Use it within five minutes. No government ID check occurs.
2. Use the `water` example in [requests.json](./Sample_Test_Data/requests.json) on the intake form. Save the returned ID, then check it in the tracker.
3. In another browser profile, sign in as `OFF-NANDED-01` with development password `demo`. On V1 the water case belongs to D002. Use the [test cases](./Test_Cases.pdf) for the review and closure sequence.

For a different Vite port, replace `5173` above, pass the new origin to the smoke script, and set `PORTAL_TEST_PORT` for portal integration scripts. Do not point them at an existing shared database.

## 5. Optional features

**Speech recognition.** Download the FP16 archive from [Indic-Transcribe Core ONNX](https://huggingface.co/Mvkd2k06/indic-transcribe-core-onnx), retain the licence and notices, and extract it. Set `INDIC_TRANSCRIBE_DIR` to the directory directly containing `encoder.fp16.onnx`, `decoder.fp16.onnx`, each matching `.onnx.data` companion and `tokenizer.json`. Set `ASR_PRELOAD=true` and restart. Check [ASR health](http://127.0.0.1:3001/api/asr) for `loaded` and `executionProvider`. With three local clips, run `node scripts/check-asr.mjs english.webm hindi.webm marathi.webm` in Backend. For NVIDIA acceleration only, install `Backend/scripts/asr/requirements.txt` with the venv's `python -m pip install -r` from the root and select `ASR_EXECUTION_PROVIDER=cuda`. A compatible NVIDIA driver is needed; CPU is the default in the template.

**Inward mail OCR (Windows x64).** The supplied setup downloads Windows CPU llama.cpp binaries, helper code and GGUF weights. The server listens on loopback by default. Review the downloaded dependencies before running. From the root in a separate terminal:

```powershell
.\.venv\Scripts\python.exe -m pip install -r Backend/scripts/ocr/requirements.txt
.\.venv\Scripts\python.exe Backend/scripts/ocr/setup.py
.\.venv\Scripts\python.exe Backend/scripts/ocr/indicocr_server.py
```

Check http://127.0.0.1:8008/health. Sign in with `DAK-NANDED-01` and `demo` at the portal and open `/postal`. A queued slip is not proof of successful extraction.

**Tracing and notifications.** See [configuration](./Environment_Configuration.md) for Phoenix, WhatsApp, and mock webhooks. None is required for the terminal OTP path.

## 6. Updating, building and troubleshooting

Before updating a populated instance, stop the API and back up PostgreSQL, the private attachment bucket and the corresponding keys securely. Reinstall from both lockfiles as needed. In Backend run `npx prisma migrate deploy` then `npm run db:generate`. For legacy database attachment blobs only, run `npm run db:migrate-attachments` with the correct key and destination, then verify downloads. Do not reset or fully reseed to resolve a migration failure.

| Symptom | Check first |
|---|---|
| Preview notice instead of connected data | Use a loopback dev URL, check shell overrides and restart Vite. For a built SPA select `connected` **before** building. |
| Proxy refusal or 403 origin mismatch | Wait for model warm-up; test port 3001 directly. Keep requests on the Vite origin, with the forwarded host including its port. |
| Database unavailable or CLI and API disagree | Check service, port, role, migration status and higher-priority environment files. Do not print secrets in shared logs. |
| Readiness 503 despite a working database | Check `PRESIDIO_PYTHON` and run `python -I -c "import presidio_analyzer, spacy, en_core_web_sm"` using the exact venv interpreter. Restart and retry after the health cache expires. |
| Invalid protection key / login 503 | Replace template placeholders on a fresh setup. For existing data restore the original keys; new keys cannot recover old ciphertext. |
| No OTP or staff login fails | Use the development server, check the terminal or linked channel and seed missing staff. Production mode disables these demo paths. |
| Missing audio or storage errors | Verify model companions, FFmpeg executable and write/hard-link support in the private bucket. |

Build checks: in Backend run `npm run typecheck` then `npm run build`; in Frontend run `npm run lint` and `npm run build`. `npm run start` in Backend serves the built API on 3001; `npm run preview` in Frontend serves its build locally. A deployed SPA needs history fallback to `index.html` and a same-origin `/api` reverse proxy for connected mode. These builds do **not** supply a production identity provider.
