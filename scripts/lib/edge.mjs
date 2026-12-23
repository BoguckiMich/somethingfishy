// Shared by the headless-Edge scripts (playtest, golden, uicheck): start and stop Edge, talk to it over CDP, touch the game.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';

const EDGE = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
export const W = 360;
export const H = 640;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function httpJson(port, path) {
  const r = await fetch(`http://127.0.0.1:${port}${path}`);
  return r.json();
}

export class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    ws.addEventListener('message', (ev) => {
      const m = JSON.parse(ev.data);
      const p = m.id && this.pending.get(m.id);
      if (!p) return;
      this.pending.delete(m.id);
      if (m.error) p.reject(new Error(`${p.method}: ${m.error.message}`));
      else p.resolve(m.result);
    });
  }
  static async connect(port) {
    const targets = await httpJson(port, '/json');
    const t = targets.find((x) => x.type === 'page');
    if (!t) throw new Error('no page target');
    const ws = new WebSocket(t.webSocketDebuggerUrl);
    await new Promise((res, rej) => {
      ws.addEventListener('open', res, { once: true });
      ws.addEventListener('error', () => rej(new Error('websocket error')), { once: true });
    });
    const c = new Cdp(ws);
    await c.emulate();
    return c;
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  // Emulation lives only as long as the connection, so every command sets it again (same values: no visible change).
  async emulate() {
    await this.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 3, mobile: true });
    await this.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  }
  close() {
    this.ws.close();
  }
}

export async function canvasRect(c) {
  return c.eval(`(() => { const r = window.__rybki.game.canvas.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; })()`);
}
export const toClient = (r, x, y) => ({ x: r.l + (x * r.w) / W, y: r.t + (y * r.h) / H });

export async function touch(c, type, r, x, y) {
  const touchPoints = type === 'touchEnd' ? [] : [{ ...toClient(r, x, y), id: 1, radiusX: 4, radiusY: 4, force: 1 }];
  await c.send('Input.dispatchTouchEvent', { type, touchPoints });
}

/** Starts a headless Edge with a fresh profile and waits for its debugging port. Returns its pid. */
export async function launchEdge(port, profileDir) {
  rmSync(profileDir, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 });
  mkdirSync(profileDir, { recursive: true });
  const child = spawn(
    EDGE,
    [
      '--headless=new',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profileDir}`,
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--mute-audio',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      `--window-size=${W},${H}`,
      'about:blank',
    ],
    { detached: true, stdio: 'ignore' },
  );
  child.unref();
  for (let i = 0; ; i++) {
    try {
      await httpJson(port, '/json/version');
      break;
    } catch {
      if (i > 80) throw new Error('Edge did not open its debugging port');
      await sleep(250);
    }
  }
  return child.pid;
}

/** taskkill /T takes the renderer and GPU children with it. */
export async function killEdge(pid) {
  await new Promise((r) => spawn('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }).on('exit', r));
}
