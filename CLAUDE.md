# CLAUDE.md — rndpig-landing

## Project Overview

Minimalist dark-themed portfolio landing page at **rndpig.com**. Central hub linking to all project subdomains. Static HTML/CSS/JS — no framework, no build step. Hosts shared playbooks consumed by every `*.rndpig.com` project.

**Repo**: https://github.com/rndpig/rndpig-landing.git (private)  
**Live site**: https://rndpig.com  
**Hosting**: GitHub Pages — `git push` to `main` → auto-deploy. No Firebase, no Docker.  
**DNS**: `rndpig.com` apex → GoDaddy → GitHub Pages A records. **All subdomains managed in Cloudflare.**

---

## Why rndpig-identity is a Separate Repo

`rndpig-landing` is GitHub Pages — it can only serve static files. `rndpig-identity` is a Python FastAPI service on dilger. They work together: `rndpig.com/admin/` is a static UI that calls `admin-api.rndpig.com`. Do not merge the repos.

---

## Deployment

```bash
git add . ; git commit -m "..." ; git push   # triggers auto-deploy to GitHub Pages
```

No build step needed. Edit files directly.

---

## File Structure

```
rndpig-landing/
├── index.html           # Single-page app launcher
├── js/arrange.js        # Arrange mode, with the vendored js/Sortable.min.js
├── js/open-in-chrome.js # "Chrome" button per card, only in the iPhone Home Screen version
├── js/update-check.js   # Reloads a saved Home Screen page when a newer version is published
│                        #   (compares GitHub Pages' Last-Modified publish time; loaded by index + admin)
├── css/styles.css       # All styles, OKLCH tokens, pig-pink dark theme
├── favicon.svg          # Snout mark on dark rounded square
├── wordmark.svg / .jpg  # Standalone brand asset (index uses inline HTML brand instead)
├── PRODUCT.md           # Impeccable design context (register: brand)
├── CNAME                # GitHub Pages custom domain
├── admin/               # Static admin UI for allowlist management (calls admin-api.rndpig.com)
└── docs/
    ├── superpowers/specs/   # Design specs (2026-07-04 landing refresh)
    ├── INTERFACE_STANDARD.md # The style guide for every rndpig.com app
    ├── SUBDOMAIN_SETUP.md   # End-to-end subdomain provisioning playbook
    └── LAWN_APP_PLAN.md     # Migration plan for lawn-control
```

---

## Linked Projects

| App | URL |
|-----|-----|
| Dinner Spinner | dinner.rndpig.com |
| Deer Deterrent | deer.rndpig.com |
| Weather Monitor | weather.rndpig.com |
| Lawn Control | lawn.rndpig.com |
| Home Maintenance | home.rndpig.com |
| Network Monitor | network.rndpig.com |
| Dept56 Gallery | dept56.rndpig.com |
| Health | health.rndpig.com |
| Grocery | grocery.rndpig.com |
| Finance | finance.rndpig.com |
| Notify | notify.rndpig.com |
| Ask | ask.rndpig.com |
| Maker | maker.rndpig.com |
| Gathering | gathering.rndpig.com |

**Standing rule: every new app that ships gets a card in `index.html` as part of
its deploy** (also a checklist item in the `home:new-app-bootstrap` skill).
The landing page is the compact portfolio view — it must never lag the portfolio.

---

## Design Conventions (refreshed 2026-07-04 — see docs/superpowers/specs/2026-07-04-landing-refresh-design.md)

- **Brand = the snout mark**: squircle disc + two tilted oval nostrils (drawn from
  real snout photos), in pig-pink, everywhere (header, favicon, admin). **Never
  the 🐷 emoji.**
- **Pink is the logo's color ONLY** (owner decision 2026-07-04): `--snout-pink:
  oklch(0.78 0.10 356)` (≈ `#eb9db3` in standalone SVGs) appears solely on the
  snout mark. All interactive UI (glyphs, hovers, buttons, links) uses the blue
  accent `oklch(0.70 0.14 259)`. OKLCH tokens in `:root`, cool dark ground, no
  light mode.
- **Typography**: Gabarito (Google Fonts), weight contrast 400–700.
- **No hero**: sticky header → app grid immediately. Launcher rows
  (glyph tile | name/desc/domain | arrow), whole card is the link.
- **Per-app line-art glyphs**: 24×24 stroke 1.75 round-cap `<symbol>`s in
  `index.html` — add one for each new app.
- **Grid**: `repeat(auto-fit, minmax(min(100%, 330px), 1fr))` — no breakpoint math.
- **Motion**: CSS-only entrance stagger; `prefers-reduced-motion` collapses it.
- **All project links**: `target="_blank" rel="noopener noreferrer"`
- **Chrome button** (2026-12-31): opened from an iPhone Home Screen icon, each card also gets a button that opens
  the app in Chrome (`googlechromes://`), where Share > Add to Home Screen works. iOS has no install API for web pages.
  A new app that has a separate `/app/` version needs `data-install="/app/"` on its card link.
- **Arrange mode** (added 2026-08-24, per-device persistence 2026-09-08): the header **Arrange**
  button toggles drag-to-reorder on the app cards (vendored `js/Sortable.min.js` = SortableJS 1.15.6
  MIT, no build/CDN; wired in `js/arrange.js`). Model: the **committed `<li>` order in `index.html`
  is the shared default** everyone sees. **Done** saves the dragged order in that browser's
  `localStorage` (key `rndpig.cardOrder`) and the page applies it on every load, so the order
  sticks per device; Escape cancels; **Reset to default** restores the committed order (Done then
  clears the stored one); cards added after an order was saved follow at the end. **Share order**
  copies (share sheet on touch devices) a link like `/?order=grocery,deer,...`; opening it on
  another device applies and saves that order there, and the param is then stripped from the URL.
  To change the committed default: paste that link (or the order) to Claude, who reorders the
  `<li>` blocks in `index.html` and pushes.

---

## Cross-Project Standards (authoritative source)

### Interface (the style guide)

`docs/INTERFACE_STANDARD.md` is the style guide for every rndpig.com app, current and future: Apple's guidelines turned
into rules for buttons, loading, sizes, contrast and wording. `scripts/hig/check-buttons.cjs` checks a running page
against it. When work on any app teaches something new, change the guide here in the same round.

### Google Analytics

All apps share measurement ID `G-JKFNH6HFHQ`. Every new app's `index.html` must include inside `<head>`:
```html
<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-JKFNH6HFHQ"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-JKFNH6HFHQ');
</script>
```

### Authentication

- Firebase project: `rndpig-admin` (`project-191989121826`) for all apps
- Token verification: `FIREBASE_PROJECT_ID=rndpig-admin`
- Email allowlist: centralized at `admin-api.rndpig.com` (rndpig-identity, port 8005 on dilger)
- Feature backends fetch allowlist via `X-API-Key: INTERNAL_API_KEY` every 60s; fall back to local `ALLOWED_EMAILS` env
- Only `rndpig@gmail.com` may add/delete allowlist entries
- Admin UI: `rndpig.com/admin/` — settings gear icon in landing nav links there

### Subdomain Provisioning

See `docs/SUBDOMAIN_SETUP.md` for the full Cloudflare tunnel + Firebase Hosting + Firebase Auth playbook.

---

## Multi-Agent Workflow

**Global subagents** (available in all projects): `architecture-scout`, `code-reviewer`, `test-runner`.

**Token tips:** `/compact` at ~50% context; `/clear` between unrelated tasks. Don't add MCP servers mid-session (breaks prompt cache).
