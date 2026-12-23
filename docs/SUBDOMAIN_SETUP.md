# Subdomain Setup Playbook — `*.rndpig.com`

**Last updated:** 2026-12-23 (tunnel, DNS and port sections)
**Audience:** AI agents and the owner provisioning a brand-new subdomain end-to-end.
**Scope:** All `*.rndpig.com` subdomains. Covers DNS, Cloudflare Tunnel, Firebase Hosting, Firebase Auth, backend wiring, and the rndpig.com landing-page card.

> **Key insight:** Even though `rndpig.com` is registered at GoDaddy, **all DNS for `rndpig.com` is delegated to Cloudflare**. You should **never need to touch GoDaddy** when adding a new subdomain. The GoDaddy nameservers point at Cloudflare; from there, every subdomain is managed in the Cloudflare dashboard. The legacy `DEPLOYMENT.md` in this repo references GoDaddy DNS — that document predates the Cloudflare migration and is no longer accurate for new subdomains.

---

## 0. Decide the subdomain shape

Before touching anything, decide:

| Question | Common answer for this stack |
|---|---|
| What is the public hostname? | `<name>.rndpig.com` (frontend) |
| Is there a backend API? | Usually yes → `<name>-api.rndpig.com` |
| Where does the frontend run? | Firebase Hosting (project `<name>-rnp`) or GitHub Pages |
| Where does the backend run? | The Dell server `dilger` (192.168.7.215) on a chosen localhost port |
| Cloudflare Tunnel routing? | Reuse existing tunnel `89d90e76-7ca7-4bef-b8de-275a4a181233` |
| Auth model? | Firebase Auth (Google sign-in) — same pattern as deer-deterrent / weather-monitor |
| Allowed Google account(s)? | Owner's account; restrict by `email` claim in backend |

**Pick a free port on dilger** for the new backend. Currently used:

| Port | Service |
|---|---|
| 8000 | deer-deterrent backend |
| 8001 | deer-deterrent ml-detector |
| 8003 | weather-monitor backend |
| 8004 | lawn-control backend |
| 8005 | rndpig-identity (admin-api) |
| 8006 | home-maintenance backend |
| 8007 | network-monitor (`network-api`) |
| 8008 | health-monitor (`health-api`) |
| 8009 | grocery-list (`grocery-api`) |
| 8010 | `hoa-dev` |
| 8011 | `ask` |
| 8013 | `maker-api` |
| 5000 | deer-deterrent coordinator |
| 1883/9001 | mosquitto |
| 8554/55123 | ring-mqtt |

This table can lag. Before picking a port, list what is in use: `ssh -n -T dilger "ss -ltn"`.

---

## 1. Cloudflare DNS — add the public hostnames

The owner manages DNS at https://dash.cloudflare.com → zone `rndpig.com`.

A typical app needs two hostnames:

| Hostname | Points to | How it gets created |
|---|---|---|
| `<name>-api` (backend) | `89d90e76-7ca7-4bef-b8de-275a4a181233.cfargotunnel.com`, proxied | Created for you when you add the route in step 2 |
| `<name>` (frontend) | Firebase Hosting | Use the records Firebase asks for in step 3f |

**Notes:**
- App frontends do not go through the tunnel. Only backends (and a few server-hosted pages) do.
- TTL: leave on Auto.
- No GoDaddy changes are required.

> If you ever need to verify nameserver delegation: in PowerShell, `Resolve-DnsName -Type NS rndpig.com`. Should return the two assigned `*.ns.cloudflare.com` servers.

---

## 2. Cloudflare Tunnel — add the backend route

The tunnel (`89d90e76-7ca7-4bef-b8de-275a4a181233`) runs as `cloudflared.service` on dilger, started with a token. **Its routes are managed in the Cloudflare Zero Trust dashboard.** The server ignores `/etc/cloudflared/config.yml`, which is left over from the old tunnel (`48dab637`); editing it does nothing.

1. Open the Cloudflare Zero Trust dashboard, find the tunnels list, and open tunnel `89d90e76`.
2. Add a public hostname: `<name>-api.rndpig.com` → `http://localhost:<backend-port>`.
3. Check that the DNS record exists in the `rndpig.com` zone and points to `89d90e76-7ca7-4bef-b8de-275a4a181233.cfargotunnel.com`.

The change applies without restarting `cloudflared`. Do not run `cloudflared tunnel route dns` with the old tunnel ID: it would point the new name at a tunnel the server is not running.

---

## 3. Firebase Hosting — create the project (skip if using GitHub Pages)

This is the established pattern for app frontends (`deer-deterrent-rnp`, `weather-monitor-rnp`).

### 3a. Create the Firebase project

In a browser → https://console.firebase.google.com → "Add project":

- **Project name:** `<name>-rnp` (e.g. `lawn-rnp`)
- **Project ID:** auto-suggested; keep it as `<name>-rnp`
- Disable Google Analytics (not used in this stack).

### 3b. Add a Web app

In the new project → ⚙️ → Project settings → "Your apps" → Web (`</>` icon):

- **App nickname:** `<name>-web`
- Skip Firebase Hosting offer in this wizard — we set it up via CLI below.
- Copy the `firebaseConfig` object that appears. You'll paste it into `frontend/src/firebase.js`.

### 3c. Enable Authentication

In the new project → Authentication → Get started → Sign-in method:
- Enable **Google** provider
- Set **Project support email** to the owner's email
- Save

### 3d. Authorize the custom domain

Authentication → Settings → **Authorized domains** → Add domain → `<name>.rndpig.com`
(The default `*.firebaseapp.com` and `*.web.app` are pre-approved.)

### 3e. CLI init in the repo

```powershell
# Once per machine if not already authed:
firebase login

# In the new project repo:
cd <project>/frontend
firebase use --add        # pick <name>-rnp, alias "default"
firebase init hosting
# Answers:
#   Public directory:        dist
#   Single-page app:         Yes
#   Set up auto-builds:      No
#   Overwrite index.html:    No
```

The resulting `firebase.json` should mirror `deer-deterrent/frontend/firebase.json` (SPA rewrites + 1-year cache headers on static assets).

### 3f. Custom domain on Firebase Hosting

Firebase Console → Hosting → Add custom domain → `<name>.rndpig.com`.

Firebase will ask for an **A record verification** (a `TXT` record). Add the TXT record in Cloudflare (DNS Only / grey cloud). Once verified, **delete the TXT** and keep the record that points `<name>` at Firebase.

> If you ever see `Site Not Found` from Firebase via the custom domain, it's almost always because the DNS record pointing at Firebase is missing or the Firebase domain wasn't authorized — re-check steps 1 and 3d.

### 3g. Deploy

```powershell
cd <project>/frontend
npm install
npm run build
firebase deploy --only hosting
```

Verify both URLs work:
- `https://<name>-rnp.web.app` (default Firebase URL)
- `https://<name>.rndpig.com` (custom domain via Cloudflare)

---

## 4. Frontend Firebase + Auth wiring

Mirror the deer-deterrent / weather-monitor pattern exactly.

### 4a. `frontend/src/firebase.js`

```javascript
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "...",                                  // from step 3b
  authDomain: "<name>-rnp.firebaseapp.com",
  projectId: "<name>-rnp",
  storageBucket: "<name>-rnp.firebasestorage.app",
  messagingSenderId: "...",
  appId: "..."
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
```

> The `apiKey` is **not a secret** — it's a public client identifier scoped to authorized domains.

### 4b. `frontend/src/hooks/useAuth.js`

Copy verbatim from `deer-deterrent/frontend/src/hooks/useAuth.js`. Provides:
- `useAuth()` returning `{ user, loading, signIn, signOut }`
- Google `signInWithPopup` flow
- `VITE_DISABLE_AUTH=true` mock-user escape hatch for local development

### 4c. API client — attach Firebase ID token

Mirror `deer-deterrent/frontend/src/api.js`. Every authenticated REST call sends:

```javascript
const token = await auth.currentUser?.getIdToken();
headers['Authorization'] = `Bearer ${token}`;
```

### 4d. Vite env vars

Use `import.meta.env.VITE_API_URL || 'https://<name>-api.rndpig.com'` in the API client. Set `VITE_DISABLE_AUTH=true` in `.env.local` only if you ever want to bypass auth locally (the owner does not test locally — but the flag exists in the pattern).

---

## 5. Backend Firebase auth wiring

Copy `deer-deterrent/backend/auth.py` verbatim, then:

1. Change `FIREBASE_PROJECT_ID = "<name>-rnp"` (this is the Firebase project ID, **not** a secret).
2. Keep the `INTERNAL_API_KEY` env-var pattern for service-to-service calls (cron jobs, other apps calling this app's API).
3. If you want to embed an API client in *another* `*.rndpig.com` app's frontend, use the `MAP_SHARE_KEY` pattern (scoped key, restricted to specific paths in middleware). Never put `INTERNAL_API_KEY` in client bundles.
4. Restrict access by email in the auth middleware:
   ```python
   ALLOWED_EMAILS = {"rndpig@gmail.com"}  # or pull from env
   if decoded.get("email") not in ALLOWED_EMAILS:
       return JSONResponse(status_code=403, content={"detail": "Not authorized"})
   ```

### CORS

In `main.py`, add the new app's origins to the CORS allowlist **and** add cross-app origins if this backend will be consumed by other rndpig apps:

```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "https://<name>-rnp.web.app",
        "https://<name>.rndpig.com",
        # cross-app consumers (if applicable):
        "https://deer.rndpig.com",
        "https://weather.rndpig.com",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

### Backend deployment on dilger

Two patterns are in use; pick one:

- **Docker Compose** (deer-deterrent): add a service to `docker-compose.yml`, `docker compose build && up -d`.
- **systemd** (weather-monitor, network-monitor): place a `<name>-backend.service` unit in `/etc/systemd/system/`, `sudo systemctl daemon-reload && sudo systemctl enable --now <name>-backend`.

Bind to the localhost port chosen in §0.

---

## 6. Update `rndpig.com` landing page

Add a card to `rndpig-landing/index.html` (between the existing project cards):

```html
<a href="https://<name>.rndpig.com" class="project-card-link" target="_blank" rel="noopener noreferrer">
    <div class="project-card">
        <h3><Display Name></h3>
        <p><One-sentence description.></p>
        <span class="project-link">View Project →</span>
    </div>
</a>
```

Then commit + push:

```powershell
cd "C:\Users\rndpi\Documents\Coding Projects\rndpig-landing"
git add index.html
git commit -m "Add <name> card to landing page"
git push
```

GitHub Pages auto-deploys from `main`. Verify at https://rndpig.com.

---

## 7. End-to-end smoke test

```powershell
# DNS
Resolve-DnsName <name>.rndpig.com
Resolve-DnsName <name>-api.rndpig.com

# Frontend
Invoke-WebRequest -UseBasicParsing https://<name>.rndpig.com -Method Head | Select-Object StatusCode

# Backend
Invoke-WebRequest -UseBasicParsing https://<name>-api.rndpig.com/health | Select-Object -ExpandProperty Content

# Tunnel + service health on dilger
ssh -n -T dilger "sudo systemctl status cloudflared --no-pager | head -10"
ssh -n -T dilger "curl -s http://localhost:<backend-port>/health"
```

Open the new app in a browser, sign in with Google, confirm you can hit an authenticated endpoint.

---

## 8. Capture what you learned

When you finish, update **this file** with anything that surprised you (port conflicts, Cloudflare flags, Firebase quirks). Then update each affected project's `.github/copilot-instructions.md` with:

- The new subdomain and port
- A pointer back to this playbook

---

## Reference: tunnel routes (as of 2026-12-23)

Tunnel `89d90e76-7ca7-4bef-b8de-275a4a181233`. The dashboard is the source of truth.

| Hostname | Port on dilger |
|---|---|
| deer-api.rndpig.com | 8000 |
| weather-api.rndpig.com | 8003 |
| lawn-api.rndpig.com | 8004 |
| admin-api.rndpig.com | 8005 |
| home-api.rndpig.com | 8006 |
| network-api.rndpig.com | 8007 |
| health-api.rndpig.com | 8008 |
| grocery-api.rndpig.com | 8009 |
| hoa-dev.rndpig.com | 8010 |
| ask.rndpig.com | 8011 |
| maker-api.rndpig.com | 8013 |

---

## Reference: which projects already follow this pattern

| Subdomain | Frontend host | Backend host | Auth |
|---|---|---|---|
| deer.rndpig.com | Firebase (`deer-deterrent-rnp`) | dilger:8000 (Docker) | Firebase + INTERNAL_API_KEY |
| weather.rndpig.com | Firebase (`weather-monitor-rnp`) | dilger:8003 (systemd) | (currently public) |
| network.rndpig.com | Firebase | dilger:8007 | Firebase |
| lawn.rndpig.com | Firebase (`lawn-rnp`) — *planned* | dilger:8004 (systemd) — *scaffold only* | Firebase + INTERNAL_API_KEY |
| dinner.rndpig.com | Firebase | — | — |
| dept56.rndpig.com | Firebase | — | — |
| rndpig.com | GitHub Pages | — | — |
