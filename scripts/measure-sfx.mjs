#!/usr/bin/env node
// Sound-pass loudness meter (slice 52, docs/SOUND_PASS.md): renders every sound effect offline (OfflineAudioContext) in headless Edge through the
// DEV server's dev/sfx-loudness.html and prints the peak / RMS / loudest-100-ms table with the trim each outlier needs.
//   npm run dev -- --port 4190      (in another terminal)
//   node scripts/measure-sfx.mjs [http://127.0.0.1:4190]
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EDGE = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const base = process.argv[2] || 'http://127.0.0.1:4190';
const port = 9444;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dir = mkdtempSync(join(tmpdir(), 'sfx-meter-'));
const edge = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${dir}`, `--remote-debugging-port=${port}`, `${base}/dev/sfx-loudness.html${process.argv[3] === "trim" ? "?trim=1" : ""}`], { stdio: 'ignore' });
let code = 1;
try {
  let target;
  for (let i = 0; i < 60 && !target; i++) {
    await sleep(500);
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      target = list.find((t) => t.type === "page" && t.url.includes("sfx-loudness"));
    } catch {
      // not up yet
    }
  }
  if (!target) throw new Error('Edge did not open the page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pending = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) pending.get(d.id)(d);
  };
  const evalJs = (expression) => new Promise((resolve) => {
    const n = ++id;
    pending.set(n, resolve);
    ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression, returnByValue: true } }));
  });
  for (let i = 0; i < 240; i++) {
    const r = await evalJs("document.getElementById('out') ? document.getElementById('out').textContent : ''");
    const text = r.result?.result?.value ?? '';
    if (text.startsWith('ERROR')) throw new Error(text);
    if (text.startsWith('DONE')) {
      console.log(text.replace(/^DONE\n/, '').replace(/\nEND$/, ''));
      code = 0;
      break;
    }
    await sleep(500);
  }
  if (code) throw new Error('timed out');
  ws.close();
} catch (e) {
  console.error(String(e));
} finally {
  edge.kill();
  await sleep(300);
  try {
    rmSync(dir, { recursive: true, force: true });
  } catch {
    // the profile is still locked; the OS cleans the temp folder
  }
  process.exit(code);
}
