# Automation Life

A complete, always-on full-stack web application combining both automation workflows:

1. **Gmail Cleanup, Starring & Calendar Reminder Agent**
   - **Flow 1 (Daily — Clean Promotions):** Searches `category:promotions older_than:1d` and moves matching emails to Trash (30-day recovery), plus a deep cleanup tool (`category:promotions older_than:120d`) to reclaim Gmail storage.
   - **Flow 2 (Hourly — Star & Calendar Remind):** Searches important & meeting emails (`(is:important OR subject:(meeting OR invitation OR interview OR "google meet")) newer_than:1d -is:starred -category:promotions`), applies the `STARRED` label, and creates Google Calendar events with a **15-minute popup reminder** in `Asia/Kolkata`.
   - **Completed Enhancement (Meeting Filter + Date/Time Parser):** Filters out non-meeting important emails (so billing alerts are starred without cluttering Calendar) and parses meeting windows like `Date: 04-12-2026 Time: 5.00pm-6.00pm` directly from the email subject/body before falling back to `+1h..+2h`.

2. **CareerRadar (GitHub Skill Profiler + Gemini Job Matcher)**
   - **Branch B (Build Skill Profile):** Fetches your public GitHub repositories (`api.github.com/users/<username>/repos?per_page=100`, skipping forks), summarizes languages/topics/descriptions, extracts conservative `0–5` skill levels with Gemini using a tolerant JSON parser, and saves an editable **Profile** table.
   - **Branch A (Daily 7:00 AM Job Matching):** Fetches remote jobs from Jobicy (`jobicy.com/api/v2/remote-jobs`), scores each role against your active skills (`level >= 2`), flags `"apply now"` (`>= 60%`) vs `"learn the missing skills first"`, deduplicates by job `link`, and captures fetch/API failures in the **Errors** table.
   - **Optional Airtable Sync:** Mirrors `Profile`, `Jobs`, and `Errors` tables to your Airtable base when configured.

3. **Built-In Always-On Scheduler & Exportable n8n Workflows**
   - Includes a persistent Node.js background scheduler (`src/instrumentation.ts`) + `/api/cron/tick` endpoint so schedules keep running without Codespaces sleeping after 30 minutes.
   - Includes **Simulation Mode** and **Dry Run Preview** so every flow can be tested immediately before connecting live API credentials.
   - Ready-to-import n8n workflow JSONs are included in [`n8n-workflows/`](./n8n-workflows) and inside the **n8n Export & Docs** tab.

---

## Quick Start (Local)

```bash
npm install
cp .env.example .env
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

- You can configure all keys directly in the **Settings & Keys** tab in the UI (stored locally in `data/automation-life.json`, ignored by git) or via `.env`.
- Click **Simulate** on any flow to test the complete end-to-end pipeline before adding credentials.

---

## Connecting Live Services

### 1. Google Cloud (Gmail + Calendar OAuth2)
1. In [Google Cloud Console](https://console.cloud.google.com), create/select your project and enable **Gmail API** and **Google Calendar API**.
2. Under **Google Auth Platform → Audience**, keep status as **Testing** and add your Gmail address under **Test users**.
3. Under **Google Auth Platform → Clients**, create a **Web application** OAuth client and add the **Authorized redirect URI** shown in the app's **Settings & Keys** tab:
   ```text
   http://localhost:3000/api/auth/google/callback
   ```
4. Paste your **Client ID** and **Client Secret** in **Settings & Keys**, save, and click **Connect Google Account** in **Chrome or Safari**.
5. **Lifetime / Non-Expiring Google Token:** In **Testing** mode, Google expires OAuth refresh tokens after ~7 days. For long-lived tokens without weekly re-login, set **Google Auth Platform → Audience → Publishing status** to **In production** (you can keep it unverified for personal use).

### 2. Google Gemini & GitHub (CareerRadar)
1. Create an API key at [Google AI Studio](https://aistudio.google.com/apikey).
2. Enter your **Gemini API Key**, model (e.g. `gemini-2.5-flash` or `gemini-2.5-flash-lite`), and **GitHub Username** in **Settings & Keys**.

### 3. Optional Airtable Sync
1. Create a base with tables `Profile`, `Jobs`, and `Errors` using lowercase field names.
2. Create a Personal Access Token at [airtable.com/create/tokens](https://airtable.com/create/tokens) with scopes `data.records:read`, `data.records:write`, and `schema.bases:read`.
3. Enable Airtable Sync in **Settings & Keys** and click **Test Airtable Connection**.

---

## Always-On Deployment (Docker + n8n)

Run both **Automation Life** (`http://localhost:3000`) and **n8n** (`http://localhost:5678`, with `N8N_PUSH_BACKEND=sse`, `N8N_SECURE_COOKIE=false`, and `TZ=Asia/Kolkata`) together:

```bash
docker compose up -d --build
```

The compose file mounts `./data` for Automation Life and `n8n_data` for n8n workflows and credentials.

### macOS Background Service (Always-On on Your Mac)

To keep Automation Life running automatically in the background across restarts on macOS:

```bash
./scripts/install-macos-service.sh
```

### GitHub Codespaces + n8n

This repository includes [`.devcontainer/devcontainer.json`](./.devcontainer/devcontainer.json) (forwarding ports `3000` and `5678`) and [`scripts/start-n8n-codespace.sh`](./scripts/start-n8n-codespace.sh):

```bash
./scripts/start-n8n-codespace.sh
```

You can then import [`n8n-workflows/gmail-cleanup-calendar-agent.json`](./n8n-workflows/gmail-cleanup-calendar-agent.json) and [`n8n-workflows/careerradar-agent.json`](./n8n-workflows/careerradar-agent.json) directly in n8n, or push them in one click from the **n8n Export & Docs** tab using your n8n API key.

---

## Verification Commands

```bash
npm test
npm run typecheck
npm run lint
npm run build
```
