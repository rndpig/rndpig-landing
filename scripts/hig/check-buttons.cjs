// Puts every visible button through its interaction states in real Chrome and lists what fails
// docs/INTERFACE_STANDARD.md. States are forced through DevTools, so nothing is ever clicked.
const fs = require('fs');
const os = require('os');
const path = require('path');

function loadPlaywright() {
  try { return require('playwright'); } catch { /* fall back to the npx cache */ }
  const cache = path.join(os.homedir(), 'AppData/Local/npm-cache/_npx');
  for (const dir of fs.existsSync(cache) ? fs.readdirSync(cache) : []) {
    const p = path.join(cache, dir, 'node_modules/playwright');
    if (fs.existsSync(p)) return require(p);
  }
  throw new Error('playwright not found: run "npx playwright --version" once');
}

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const url = arg('url');
if (!url) { console.error('usage: check-buttons.cjs --url URL [--setup steps.cjs] [--themes light,dark] [--out dir]'); process.exit(2); }
const setup = arg('setup') ? require(path.resolve(arg('setup'))) : {};
const screens = setup.screens?.length ? setup.screens : [{ name: 'home', go: async () => {} }];
const themes = arg('themes', 'dark').split(',');
const out = arg('out');
if (out) fs.mkdirSync(out, { recursive: true });

const VIEWS = [
  { name: 'desktop', min: 28, opts: { viewport: { width: 1440, height: 1000 } } },
  { name: 'phone', min: 44, opts: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
];

// Runs in the page: tag one example of each kind of button and measure it at rest.
function collect() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const rgba = (color) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1);
  const lum = (c) => {
    const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  // Null when an image, gradient or blur is behind the text: a person has to look at that one.
  const backdrop = (el) => {
    const layers = [];
    for (let n = el; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.backgroundImage !== 'none' || (s.backdropFilter && s.backdropFilter !== 'none')) return null;
      const c = rgba(s.backgroundColor);
      if (c[3] > 0) layers.push(c);
      if (c[3] === 1) break;
    }
    return layers.reverse().reduce((under, top) => over(top, under), [255, 255, 255, 1]);
  };
  const ownText = (el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent.trim() || !n.parentElement.getClientRects().length) continue;
      if (n.parentElement.closest('.sr-only, .visually-hidden')) continue;
      return n.parentElement;
    }
    return null;
  };
  const named = (el) => (el.getAttribute('aria-label') || el.textContent.trim() || el.title || el.value
    || el.querySelector('img[alt]:not([alt=""])')?.alt || el.querySelector('svg title')?.textContent
    || (el.getAttribute('aria-labelledby') || '').split(' ').map((id) => document.getElementById(id)?.textContent || '').join('')
    || (el.labels && el.labels[0]?.textContent) || '').trim();
  const seen = new Set();
  const found = [];
  const query = 'button, [role=button], [role=tab], [role=switch], [role=menuitem], [role=radio], summary, input[type=button], input[type=submit], a[class*=btn], a[class*=button], nav a, a[aria-current], label:has(input[type=file]), label:has(input[type=checkbox]), label:has(input[type=radio])';
  const listed = [...document.querySelectorAll(query)].filter((el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && el.getBoundingClientRect().width > 0 && !el.closest('[inert], [aria-hidden=true]') && getComputedStyle(el).pointerEvents !== 'none');
  // With a dialog open, only what is inside it can be used.
  const top = [...document.querySelectorAll('[aria-modal=true], dialog[open], [role=dialog], [role=alertdialog]')].filter((d) => d.checkVisibility()).at(-1);
  const all = top ? listed.filter((el) => top.contains(el)) : listed;
  for (const el of all) {
    const attrs = ['aria-pressed', 'aria-selected', 'aria-current', 'aria-checked', 'aria-expanded'].map((a) => el.getAttribute(a)).join();
    const r0 = el.getBoundingClientRect();
    const key = [el.tagName, el.getAttribute('class'), el.disabled, attrs, Math.round(r0.height)].join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    const r = el.getBoundingClientRect();
    const cx = r.x + r.width / 2;
    const cy = r.y + r.height / 2;
    const reach = (dx, dy) => {
      let d = 0;
      while (d < 24) {
        const x = cx + dx * (d + 1); const y = cy + dy * (d + 1);
        const hit = document.elementFromPoint(x, y);
        if (!hit || !(el === hit || el.contains(hit) || [...(el.labels || [])].some((l) => l.contains(hit)))) break;
        d += 1;
      }
      return d;
    };
    const covered = !el.disabled && !(document.elementFromPoint(cx, cy) && el.contains(document.elementFromPoint(cx, cy)));
    const hit = [Math.max(r.width, reach(-1, 0) + reach(1, 0)), Math.max(r.height, reach(0, -1) + reach(0, 1))].map(Math.round);
    const text = ownText(el);
    let contrast = null; let size = null; let large = false;
    if (text) {
      const s = getComputedStyle(text);
      size = parseFloat(s.fontSize);
      large = size >= 18 || Number(s.fontWeight) >= 700;
      const bg = backdrop(text);
      if (bg) {
        const [a, b] = [lum(over(rgba(s.color), bg)), lum(bg)].sort((x, y) => y - x);
        contrast = Math.round(((a + 0.05) / (b + 0.05)) * 100) / 100;
      }
    }
    el.setAttribute('data-hig', String(found.length));
    found.push({
      id: found.length, name: named(el).replace(/\s+/g, ' ').slice(0, 48), tag: el.tagName.toLowerCase(), cls: String(el.getAttribute('class') || '').slice(0, 90),
      disabled: !!el.disabled || el.getAttribute('aria-disabled') === 'true', busy: el.getAttribute('aria-busy') === 'true',
      selectable: ['aria-pressed', 'aria-selected', 'aria-current', 'aria-checked'].find((a) => el.hasAttribute(a)) || null,
      hit, contrast, size, large, covered,
    });
  }
  const real = 'a[href], button, label, input, select, summary, svg, [role=button], [role=tab], [role=switch], [role=menuitem], [role=radio], [tabindex]';
  const plain = [...new Set([...(top || document.body).querySelectorAll('*')]
    .filter((el) => getComputedStyle(el).cursor === 'pointer' && getComputedStyle(el.parentElement).cursor !== 'pointer' && !el.closest(real) && !el.querySelector('a[href], button') && el.checkVisibility())
    .map((el) => `${el.tagName.toLowerCase()}.${el.getAttribute('class') || ''}`.slice(0, 80)))];
  return { found, plain, total: all.length, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
}

// Runs in the page: everything about a button that a person could see change.
function look(id) {
  const el = document.querySelector(`[data-hig="${id}"]`);
  if (!el) return null;
  const props = ['backgroundColor', 'backgroundImage', 'color', 'borderColor', 'boxShadow', 'opacity', 'filter', 'textDecorationLine', 'fontWeight', 'fill', 'stroke'];
  const read = (node, pseudo) => { const s = getComputedStyle(node, pseudo); return props.map((p) => s[p]).concat(pseudo ? [s.content, s.display, s.animationName] : []).join(';'); };
  const s = getComputedStyle(el);
  // The ring against the solid color around the button; null when a person has to judge.
  const ringContrast = (node, st) => {
    if (st.outlineStyle === 'none' || parseFloat(st.outlineWidth) < 1) return null;
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    const g = c.getContext('2d');
    const px = (v) => { g.clearRect(0, 0, 1, 1); g.fillStyle = v; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data]; };
    let bg = [255, 255, 255, 255];
    for (let n = parseFloat(st.outlineOffset) < 0 ? node : node.parentElement; n; n = n.parentElement) {
      const around = getComputedStyle(n);
      const v = px(around.backgroundColor);
      if (around.backgroundImage !== 'none' || (v[3] > 0 && v[3] < 255)) return null;
      if (v[3] === 255) { bg = v; break; }
    }
    const lum = (v) => {
      const [r, gr, b] = v.map((x) => { const k = x / 255; return k <= 0.04045 ? k / 12.92 : ((k + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * r + 0.7152 * gr + 0.0722 * b;
    };
    const line = px(st.outlineColor);
    if (line[3] !== 255) return null;
    const [a, b] = [lum(line), lum(bg)].sort((x, y) => y - x);
    return Math.round(((a + 0.05) / (b + 0.05)) * 100) / 100;
  };
  const inner = [...el.querySelectorAll('*')].slice(0, 6).map((n) => read(n)).join('|');
  const ring = (st) => (st.outlineStyle !== 'none' && parseFloat(st.outlineWidth) >= 1 ? `${st.outlineWidth} ${st.outlineColor}` : '');
  return { paint: [read(el), read(el, '::before'), read(el, '::after'), inner].join('||'), shape: `${s.transform};${s.scale};${s.translate}`, ring: ring(s), ringContrast: ringContrast(el, s) };
}

async function check(page, cdp, view, label) {
  await page.evaluate(() => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync('*,*::before,*::after{transition:none!important;animation:none!important}');
    document.adoptedStyleSheets.push(sheet);
  });
  const { found, plain, total, overflow } = await page.evaluate(collect);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
  const problems = plain.map((detail) => ({ rule: 'tappable-but-not-a-button', detail }));
  const notes = [];
  if (overflow > 1) problems.push({ rule: 'page-scrolls-sideways', detail: `${overflow}px` });
  for (const b of found) {
    const fail = (rule, detail) => problems.push({ rule, button: b.name || '(no name)', cls: b.cls, detail });
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: `[data-hig="${b.id}"]` });
    if (!nodeId) continue;
    const force = async (states) => {
      await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: states });
      return page.evaluate(look, b.id);
    };
    const rest = await force([]);
    if (!rest) continue;
    if (!b.name) fail('no-accessible-name');
    if (b.covered) fail('covered-by-something');
    if (view.min && !b.covered && Math.min(...b.hit) < view.min - 1) fail(Math.min(...b.hit) < (view.min === 44 ? 28 : 20) ? 'hit-area-below-floor' : 'hit-area-small', b.hit.join('x'));
    if (b.busy) {
      // A waiting button has no hover, press or readable label. It only has to stay still.
      const press = await force(['hover', 'active']);
      if (press.paint !== rest.paint) notes.push(`busy button reacts to a press: ${b.name}`);
      await force([]);
      continue;
    }
    const least = b.large ? 3 : 4.5;
    if (!b.disabled && b.contrast !== null && b.contrast < least) fail('contrast', `${b.contrast} needs ${least}`);
    if (b.size && b.size < (view.name === 'phone' ? 11 : 10)) fail('text-too-small', `${b.size}px`);
    const hover = await force(['hover']);
    if (b.disabled) {
      const press = await force(['hover', 'active']);
      if (hover.paint !== rest.paint || press.paint !== rest.paint) fail('disabled-still-reacts');
      await force([]);
      continue;
    }
    const press = await force(view.name === 'desktop' ? ['hover', 'active'] : ['active']);
    if (press.paint === rest.paint) fail(press.shape === rest.shape ? 'no-pressed-state' : 'pressed-is-motion-only');
    else if (view.name === 'desktop' && press.paint === hover.paint && press.shape === hover.shape) fail('pressed-same-as-hover');
    if (view.name === 'desktop' && hover.paint === rest.paint && b.selectable !== 'aria-current') fail('no-hover-state');
    if (view.name === 'phone' && hover.paint !== rest.paint) fail('hover-sticks-on-touch');
    const focus = await force(['focus', 'focus-visible']);
    if (!focus.ring && focus.paint === rest.paint) fail('no-focus-ring');
    else if (focus.ringContrast !== null && focus.ringContrast < 3) fail('focus-ring-faint', `${focus.ringContrast} needs 3`);
    await force([]);
    // Only the look of an attribute is tried here, and it is put back straight away.
    const withAttr = async (name, value) => {
      await page.evaluate(([id, n, v]) => { const el = document.querySelector(`[data-hig="${id}"]`); el.dataset.higOld = el.getAttribute(n) ?? '\u0000'; el.setAttribute(n, v); }, [b.id, name, value]);
      const seen = await page.evaluate(look, b.id);
      await page.evaluate(([id, n]) => { const el = document.querySelector(`[data-hig="${id}"]`); if (el.dataset.higOld === '\u0000') el.removeAttribute(n); else el.setAttribute(n, el.dataset.higOld); delete el.dataset.higOld; }, [b.id, name]);
      return seen;
    };
    if (['button', 'input'].includes(b.tag) && !b.selectable) {
      if ((await withAttr('disabled', '')).paint === rest.paint) notes.push(`would look the same if it were disabled: ${b.name}`);
    }
  }
  return { screen: label, view: view.name, buttons: total, kinds: found.length, unmeasuredContrast: found.filter((b) => b.size && b.contrast === null).length, problems, notes };
}

(async () => {
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ channel: 'chrome' });
  const jobs = VIEWS.flatMap((view) => themes.map((theme) => ({ view, theme })));
  const results = (await Promise.all(jobs.map(async ({ view, theme }) => {
    const context = await browser.newContext({ ...view.opts, colorScheme: theme, reducedMotion: 'reduce' });
    const done = [];
    for (const screen of screens) {
      if (screen.views && !screen.views.includes(view.name)) continue;
      const label = `${screen.name}-${view.name}-${theme}`;
      const page = await context.newPage();
      try {
        if (setup.before) await setup.before(page);
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
        await page.waitForTimeout(setup.settle ?? 1500);
        await screen.go(page);
        await page.mouse.move(0, 0); // or the button that opened this screen still counts as hovered
        await page.waitForTimeout(400);
        if (out) await page.screenshot({ path: path.join(out, `${label}.png`) });
        done.push(await check(page, await context.newCDPSession(page), view, label));
      } catch (e) {
        done.push({ screen: label, view: view.name, error: String(e.message).split('\n')[0], problems: [{ rule: 'screen-did-not-open' }] });
      }
      await page.close();
    }
    await context.close();
    return done;
  }))).flat();
  await browser.close();
  if (out) fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(results, null, 1));
  const tally = {};
  for (const r of results) {
    console.log(`\n${r.screen}: ${r.error || `${r.buttons} buttons, ${r.kinds} kinds, ${r.problems.length} problems, ${r.unmeasuredContrast} to judge by eye`}`);
    const lines = new Map();
    for (const p of r.problems) {
      tally[p.rule] = (tally[p.rule] || 0) + 1;
      const k = `  ${p.rule}${p.button ? `  "${p.button}"  .${p.cls}` : ''}${p.detail ? `  ${p.detail}` : ''}`;
      lines.set(k, (lines.get(k) || 0) + 1);
    }
    for (const k of lines.keys()) console.log(k);
    for (const n of new Set(r.notes || [])) console.log(`  note: ${n}`);
  }
  console.log('\nTOTAL', JSON.stringify(tally));
  process.exit(Object.keys(tally).length ? 1 : 0);
})();
