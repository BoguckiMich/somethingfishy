#!/usr/bin/env node
// Before/after check for refactors: plays fixed scenes with a fixed clock and fixed dice, and stores the game state, the texts and the
// picture after every step. `record <dir>` on the old code, `compare <dir>` on the new: any difference is a change in behaviour.
//   node scripts/golden.mjs record <dir> [--jobs 4] [--only name]
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Cdp, H, W, canvasRect, killEdge, launchEdge, sleep, touch } from './lib/edge.mjs';
import { SCENES } from './lib/goldenScenes.mjs';
import { serveDevBundle } from './lib/site.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : d);
const [mode, dir] = args;
if (!['record', 'compare'].includes(mode) || !dir) {
  console.error('usage: golden.mjs record|compare <dir> [--jobs n] [--only name] [--port 9500]');
  process.exit(2);
}

const only = opt('only');
const scenes = SCENES.filter((s) => !only || only.split(',').some((o) => s.name.includes(o)));

/** Runs before the page's own code: time stands still until the harness ticks, and the dice are seeded. */
const FREEZE = `(() => {
  const RealDate = Date, t0 = new RealDate(2026, 11, 23, 11, 0, 0).getTime();
  window.__vt = 0;
  class D extends RealDate { constructor(...a) { if (a.length) super(...a); else super(t0 + window.__vt); } static now() { return t0 + window.__vt; } }
  window.Date = D;
  performance.now = () => 1000 + window.__vt;
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => raf(() => f(1000 + window.__vt));
  window.__dice = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  Math.random = window.__dice(1);
  // No sound: its noise buffers and pitches roll dice whenever the audio device happens to be awake.
  delete window.AudioContext; delete window.webkitAudioContext;
  window.__errors = [];
  window.addEventListener('error', (e) => window.__errors.push(String(e.message)));
  window.addEventListener('unhandledrejection', (e) => window.__errors.push(String(e.reason)));
})()`;

const SNAP = `(() => {
  const h = window.__rybki, s = h.scene;
  h.draw(); // the only frame that is drawn: ticks in between are not looked at
  const png = h.game.canvas.toDataURL('image/png');
  const texts = s.children.list.filter((o) => o.type === 'Text' && o.visible && o.text).map((o) => o.text + ' @' + Math.round(o.x) + ',' + Math.round(o.y));
  const clean = (v) => JSON.parse(JSON.stringify(v, (k, x) => (typeof x === 'function' ? undefined : typeof x === 'number' ? Math.round(x * 1e6) / 1e6 : x)));
  return { state: clean({ loc: s.loc.id, player: s.player, clock: s.clock, fishing: s.state, companions: s.companions.state }), texts, dom: [...document.querySelectorAll('.rb-panel')].map((p) => p.innerText), errors: window.__errors, png };
})()`;

const LINE_BOT = `(() => { const s = window.__rybki.scene.state; if (s.kind !== 'fighting') return null; if (!s.line) return s.bar.fish > s.bar.zone; const l = s.line; return l.phase !== 'warn' && l.phase !== 'run' && l.tension < (l.goldLo + l.goldHi) / 2 - 0.03; })()`;

async function ready(c) {
  for (let i = 0; i < 200; i++) {
    try {
      if (await c.eval('!!(window.__rybki && window.__rybki.scene && document.fonts.check("10px VT323"))')) return;
    } catch {
      /* still navigating */
    }
    await sleep(100);
  }
  throw new Error('the game did not start');
}

async function act(c, [what, ...a]) {
  const tick = (ms) => c.eval(`window.__rybki.tick(${ms})`);
  const press = async (type, x, y) => touch(c, type, await canvasRect(c), x, y);
  if (what === 'step') return tick(a[0]);
  if (what === 'tap' || what === 'hold') {
    await press('touchStart', a[0], a[1]);
    await tick(a[2] ?? 80);
    await press('touchEnd', a[0], a[1]);
    return tick(100);
  }
  if (what === 'swipe') {
    await press('touchStart', a[0], a[1]);
    for (let i = 1; i <= 4; i++) {
      await tick(50);
      await press('touchMove', a[0] + ((a[2] - a[0]) * i) / 4, a[1] + ((a[3] - a[1]) * i) / 4);
    }
    await press('touchEnd', a[2], a[3]);
    return tick(100);
  }
  if (what === 'wait') {
    return c.eval(`(() => { const h = window.__rybki; for (let t = 0; t < ${a[1] ?? 60000} && h.scene.state.kind !== '${a[0]}'; t += 200) h.tick(200); })()`);
  }
  if (what === 'fight') {
    let down = false;
    for (let t = 0; t < 60000; t += 100) {
      const want = await c.eval(LINE_BOT);
      if (want === null) break;
      if (want !== down) await press(want ? 'touchStart' : 'touchEnd', 180, 300);
      down = want;
      await tick(100);
    }
    if (down) await press('touchEnd', 180, 300);
    return tick(100);
  }
  if (what === 'click') {
    // A DOM button by (part of) its label or aria-label.
    const ok = await c.eval(`(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.innerText + ' ' + (x.getAttribute('aria-label') ?? '')).includes(${JSON.stringify(a[0])})); b?.click(); return !!b; })()`);
    if (!ok) throw new Error(`no button "${a[0]}"`);
    await sleep(150);
    return tick(100);
  }
  if (what === 'real') return sleep(a[0]); // DOM cards and page timers run on real time
  throw new Error(`unknown action ${what}`);
}

async function play(c, scene) {
  const t = Date.now();
  await c.send('Page.navigate', { url: 'about:blank' });
  await c.send('Page.navigate', { url: `${base}/?harness=1&skipnames&${scene.url}` });
  await sleep(300);
  await ready(c);
  await c.eval(`(() => { const h = window.__rybki, tick = h.tick; const draw = h.game.step.bind(h.game); h.game.step = () => {}; h.draw = () => { h.game.step = draw; h.render(); h.game.step = () => {}; }; const dice = window.__dice(7); h.tick = (ms) => { for (let left = ms; left > 0; left -= 50) window.__vt += Math.min(50, left); Math.random = dice; tick.call(h, ms); Math.random = window.__dice(3); }; })()`);
  const boot = Date.now() - t;
  const out = [];
  let n = 0;
  // Only a tick may use the scene's dice: sounds and page timers run on real time, so they get their own.
  for (const step of [['step', 1000], ...scene.steps]) {
    await act(c, step);
    const { png, ...rest } = await c.eval(SNAP);
    const bytes = Buffer.from(png.split(',')[1], 'base64');
    out.push({ n: n++, step: step.join(' '), ...rest, picture: createHash('sha1').update(bytes).digest('hex'), bytes });
  }
  times.push([Date.now() - t, boot, scene.name]);
  return out;
}

/** The first paths where two plain values differ. */
function diff(a, b, path = '', out = []) {
  if (out.length > 5 || a === b) return out;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) out.push(`${path}: ${JSON.stringify(a)?.slice(0, 90)} -> ${JSON.stringify(b)?.slice(0, 90)}`);
  else for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diff(a[k], b[k], `${path}.${k}`, out);
  return out;
}

const { base, close } = await serveDevBundle();
const times = [];
const queue = [...scenes];
const bad = [];
mkdirSync(dir, { recursive: true });
async function worker(i) {
  const port = Number(opt('port', 9500)) + i;
  const profile = join(tmpdir(), `rybki-golden-${process.pid}-${port}`);
  const pid = await launchEdge(port, profile);
  try {
    const c = await Cdp.connect(port);
    await c.send('Page.enable');
    await c.send('Page.addScriptToEvaluateOnNewDocument', { source: FREEZE });
    for (let s = queue.shift(); s; s = queue.shift()) {
      const file = join(dir, `${s.name}.json`);
      try {
        const got = await play(c, s);
        const plain = got.map(({ bytes, ...r }) => r);
        const errors = plain.at(-1).errors;
        if (errors.length) bad.push(`${s.name}: page errors ${errors.slice(0, 3).join(' | ')}`);
        if (mode === 'record') {
          writeFileSync(file, JSON.stringify(plain));
          got.forEach((g) => writeFileSync(join(dir, `${s.name}-${g.n}.png`), g.bytes));
        } else if (!existsSync(file)) bad.push(`${s.name}: nothing recorded`);
        else {
          const was = JSON.parse(readFileSync(file, 'utf8'));
          const k = plain.findIndex((p, j) => diff(was[j], p).length > 0);
          if (k >= 0) {
            bad.push(`${s.name} step ${k} (${plain[k].step}):\n    ${diff(was[k], plain[k]).join('\n    ')}`);
            writeFileSync(join(dir, `${s.name}-${k}.new.png`), got[k].bytes);
          }
        }
      } catch (e) {
        bad.push(`${s.name}: ${e.message}`);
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
await Promise.all(Array.from({ length: Math.min(Number(opt('jobs', 6)), scenes.length) }, (_, i) => worker(i)));
console.log(`${mode}: ${scenes.length} scenes in ${Math.round((Date.now() - t0) / 1000)} s (${W}x${H}); ${bad.length ? `DIFFERENT:\n${bad.join('\n')}` : 'all fine'}`);
console.log(`slowest: ${times.sort((a, b) => b[0] - a[0]).slice(0, 6).map(([ms, boot, name]) => `${name} ${(ms / 1000).toFixed(1)} s (start ${(boot / 1000).toFixed(1)})`).join(', ')}`);
close();
process.exit(bad.length ? 1 : 0);
