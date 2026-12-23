#!/usr/bin/env node
// Opens every panel at phone width (360x640) in English and Polish, turns every tab, and checks that nothing sticks out of its panel, no
// label is cut and no two buttons overlap; then presses every enabled Buy in the shop of every place and checks that it buys.
//   node scripts/uicheck.mjs [--shots <dir>]
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Cdp, H, W, killEdge, launchEdge, sleep } from './lib/edge.mjs';
import { serveDevBundle } from './lib/site.mjs';

const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
if (shots) mkdirSync(shots, { recursive: true });
const FULL = 'time=12&camp=all&log=all&travel=1&finale=1&drill=1&coins=99999&kit=1&spices=all&cl=done&milestones=all&fossils=all&album=9&dishes=3&craving=perch:grill&kitchen=1&glasshouse=1&recipes=all&sticks=all';
const PLACES = ['quiet-lake', 'river-bend', 'old-quarry', 'sea-pier', 'frozen-pond', 'underground-lake'];
const PANELS = ['shop', 'bag', 'bagfull', 'log', 'quests', 'weekly', 'settings', 'baits', 'box', 'advent', 'wardrobe', 'checklist', 'treasure', 'nap', 'map', 'sounds', 'table'];
const jobs = [
  ...['en', 'pl'].flatMap((lang) => PANELS.map((p) => ({ name: `${p}-${lang}`, url: `${FULL}&lang=${lang}&debug=${p}` }))),
  ...['en', 'pl'].flatMap((lang) => ['checklist', 'shop'].flatMap((p) => PLACES.slice(1).map((place) => ({ name: `${p}-${place}-${lang}`, url: `${FULL}&lang=${lang}&debug=${p}&place=${place}`, buy: p === 'shop' && lang === 'en' })))),
  { name: 'shop-buy', url: `${FULL}&debug=shop`, buy: true },
  // The clothes are on sale from January 7.
  { name: 'shop-clothes', url: `${FULL}&debug=shop&date=2027-01-07`, buy: true },
  { name: 'shop-clothes-pl', url: `${FULL}&debug=shop&date=2027-01-07&lang=pl` },
  { name: 'shop-new-player', url: 'time=12&debug=shop&coins=30', buy: true },
];

/** Problems of the panel on screen, as texts. */
const LAYOUT = `(() => {
  const out = [], panel = [...document.querySelectorAll('.rb-panel')].at(-1);
  if (!panel) return ['no panel is open'];
  const box = panel.getBoundingClientRect(), name = (e) => (e.getAttribute('aria-label') || e.innerText || e.tagName).trim().replace(/\\s+/g, ' ').slice(0, 40);
  if (box.left < -0.5 || box.right > ${W} + 0.5 || box.top < -0.5 || box.bottom > ${H} + 0.5) out.push('the panel is larger than the screen');
  const sideways = (e) => { for (let p = e.parentElement; p && p !== panel; p = p.parentElement) if (/(auto|scroll)/.test(getComputedStyle(p).overflowX) && !p.classList.contains('rb-scroll')) return true; return false; };
  for (const e of panel.querySelectorAll('*')) {
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height || sideways(e)) continue;
    if (r.right > box.right + 0.5 || r.left < box.left - 0.5) out.push('sticks out: ' + name(e));
    if (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 1) out.push('label is cut: ' + name(e));
  }
  const b = [...panel.querySelectorAll('button')].map((e) => ({ e, r: e.getBoundingClientRect() })).filter((x) => x.r.width && x.r.height);
  for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) {
    if (b[i].e.contains(b[j].e) || !!b[i].e.closest('.rb-scroll') !== !!b[j].e.closest('.rb-scroll')) continue;
    const w = Math.min(b[i].r.right, b[j].r.right) - Math.max(b[i].r.left, b[j].r.left), h = Math.min(b[i].r.bottom, b[j].r.bottom) - Math.max(b[i].r.top, b[j].r.top);
    if (w > 2 && h > 2 && b[i].e.getAttribute('aria-label') !== 'Close' && b[j].e.getAttribute('aria-label') !== 'Close') out.push('buttons overlap: ' + name(b[i].e) + ' / ' + name(b[j].e));
  }
  return [...new Set(out)];
})()`;

/** Presses every enabled Buy on this tab once (the list is rebuilt after each) and returns the ones that took no coins. */
const BUY = `(() => {
  const bad = [], done = new Set(); let bought = 0;
  for (let i = 0; i < 60; i++) {
    const b = [...document.querySelectorAll('.rb-scroll button')].find((x) => !x.disabled && /^Buy /.test(x.getAttribute('aria-label') ?? '') && !done.has(x.getAttribute('aria-label')));
    if (!b) break;
    const label = b.getAttribute('aria-label'), price = Number(label.match(/(\\d+) coins$/)?.[1]);
    done.add(label);
    const before = window.__rybki.scene.player.coins;
    b.click();
    const paid = before - window.__rybki.scene.player.coins;
    if (paid !== price) bad.push(label + ' took ' + paid); else bought++;
  }
  return { bad, bought };
})()`;

const { base, close } = await serveDevBundle();
const bad = [];
let views = 0;
let bought = 0;
async function worker(i) {
  const port = 9540 + i;
  const profile = join(tmpdir(), `rybki-ui-${process.pid}-${port}`);
  const pid = await launchEdge(port, profile);
  try {
    const c = await Cdp.connect(port);
    await c.send('Page.enable');
    for (let j = jobs.shift(); j; j = jobs.shift()) {
      await c.send('Page.navigate', { url: 'about:blank' });
      await c.send('Page.navigate', { url: `${base}/?harness=1&skipnames&${j.url}${j.url.includes("date=") ? "" : "&date=2026-12-23"}&hour=11` });
      for (let t = 0; t < 300; t++) {
        await sleep(100);
        if (await c.eval('!!(window.__rybki && window.__rybki.scene && document.fonts.status === "loaded")').catch(() => false)) break;
      }
      await c.eval('window.__rybki.tick(300)');
      // The tabs are walked by position; one tab may bring others (the shop's departments, the log's places).
      const seen = new Set();
      for (let k = -1; k < 24; k++) {
        const tab = k < 0 ? 'start' : await c.eval(`(() => { const t = [...document.querySelectorAll('[role=tab]')][${k}]; if (!t) return null; t.click(); return t.innerText || '?'; })()`);
        if (tab === null) break;
        if (seen.has(`${k}${tab}`)) continue;
        seen.add(`${k}${tab}`);
        views++;
        const got = await c.eval(LAYOUT);
        for (const g of got) bad.push(`${j.name} [${tab.replace(/\s+/g, ' ')}] ${g}`);
        if (shots) writeFileSync(join(shots, `${j.name}-${k + 1}.png`), Buffer.from((await c.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: W, height: H, scale: 1 / 3 } })).data, 'base64'));
        if (j.buy) {
          const r = await c.eval(BUY);
          bought += r.bought;
          for (const g of r.bad) bad.push(`${j.name} [${tab.replace(/\s+/g, ' ')}] ${g}`);
        }
      }
    }
    c.close();
  } finally {
    await killEdge(pid);
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    } catch {
      /* Edge still holds a file; the temp folder is cleaned by the system */
    }
  }
}
const t0 = Date.now();
await Promise.all(Array.from({ length: 5 }, (_, i) => worker(i)));
close();
console.log(`${views} views, ${bought} things bought, ${Math.round((Date.now() - t0) / 1000)} s`);
console.log(bad.length ? `PROBLEMS (${bad.length}):\n${bad.join('\n')}` : 'all fine');
process.exit(bad.length ? 1 : 0);
