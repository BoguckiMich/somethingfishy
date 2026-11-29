/**
 * The local error log (slice 38): a small ring buffer of the last errors, kept on the device only (nothing is
 * ever sent anywhere) so a "Copy diagnostic log" button can hand it to the developer. Pure: the browser side
 * (storage, window.onerror) lives in src/errorLog.ts.
 */
export interface ErrorEntry {
  /** Epoch milliseconds. */
  t: number;
  /** Where it came from: 'error', 'promise', 'webgl', 'boot' ... */
  kind: string;
  msg: string;
  /** The first few stack lines, when there was a stack. */
  stack?: string;
}

export const ERROR_LOG_KEY = 'rybki.errors.v1';
export const ERROR_LOG_MAX = 50;
export const MSG_MAX = 300;
export const STACK_MAX = 600;
export const STACK_LINES = 6;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const cut = (s: string, max: number): string => (s.length > max ? `${s.slice(0, max - 3)}...` : s);

/** What an Error, a string or anything thrown looks like as text. */
export function describeError(e: unknown): { msg: string; stack?: string } {
  if (e instanceof Error) return { msg: e.message || e.name || 'Error', ...(e.stack ? { stack: e.stack } : {}) };
  if (typeof e === 'string') return { msg: e };
  if (isObj(e) && typeof e.message === 'string') return { msg: e.message, ...(typeof e.stack === 'string' ? { stack: e.stack } : {}) };
  try {
    return { msg: String(e) };
  } catch {
    return { msg: 'unknown error' };
  }
}

/** A capped entry: message and stack cut short, stack limited to a few lines. */
export function makeEntry(kind: string, e: unknown, now: number): ErrorEntry {
  const { msg, stack } = describeError(e);
  const shortStack = stack?.split('\n').slice(0, STACK_LINES).map((l) => l.trim()).join('\n');
  return { t: Math.floor(now), kind: cut(kind, 20), msg: cut(msg, MSG_MAX), ...(shortStack ? { stack: cut(shortStack, STACK_MAX) } : {}) };
}

/** Adds an entry at the end and drops the oldest beyond the limit. */
export const addEntry = (log: readonly ErrorEntry[], entry: ErrorEntry, max = ERROR_LOG_MAX): ErrorEntry[] => [...log, entry].slice(-max);

/** Anything -> a valid log: unusable entries are dropped, texts capped, only the last `max` kept. */
export function normalizeErrorLog(v: unknown, max = ERROR_LOG_MAX): ErrorEntry[] {
  if (!Array.isArray(v)) return [];
  const out: ErrorEntry[] = [];
  for (const e of v) {
    if (!isObj(e) || typeof e.t !== 'number' || !Number.isFinite(e.t) || typeof e.msg !== 'string') continue;
    out.push({
      t: Math.min(8.64e15, Math.max(-8.64e15, Math.floor(e.t))),
      kind: typeof e.kind === 'string' ? cut(e.kind, 20) : 'error',
      msg: cut(e.msg, MSG_MAX),
      ...(typeof e.stack === 'string' && e.stack ? { stack: cut(e.stack, STACK_MAX) } : {}),
    });
  }
  return out.slice(-max);
}

export function parseErrorLog(text: string | null | undefined): ErrorEntry[] {
  if (!text) return [];
  try {
    return normalizeErrorLog(JSON.parse(text));
  } catch {
    return [];
  }
}

export const serializeErrorLog = (log: readonly ErrorEntry[]): string => JSON.stringify(log);

/** The log as readable text, oldest first. */
export function formatErrorLog(log: readonly ErrorEntry[]): string {
  if (log.length === 0) return '(no errors logged)';
  return log
    .map((e) => `${new Date(e.t).toISOString()} [${e.kind}] ${e.msg}${e.stack ? `\n${e.stack.split('\n').map((l) => `    ${l}`).join('\n')}` : ''}`)
    .join('\n');
}

export interface DiagnosticInfo {
  version: string;
  buildDate: string;
  userAgent: string;
  screen: string;
  renderScale: number;
  place: string;
  now: number;
}

/** The whole text block that "Copy diagnostic log" puts on the clipboard. */
export function formatDiagnostic(info: DiagnosticInfo, log: readonly ErrorEntry[]): string {
  return [
    'Something Fishy diagnostic log',
    `Time: ${new Date(info.now).toISOString()}`,
    `Version: ${info.version} (built ${info.buildDate})`,
    `Place: ${info.place}`,
    `Screen: ${info.screen}, render scale ${info.renderScale}`,
    `Browser: ${info.userAgent}`,
    '',
    `Errors (${log.length}):`,
    formatErrorLog(log),
  ].join('\n');
}

/**
 * Tells "the game never got going" from "something broke during play": errors before the first frames are
 * boot failures and get the boot error card.
 */
export interface BootGuard {
  /** Call on every rendered frame. */
  frame(): void;
  /** Call on any error; fires `onBootFailure` the first time one arrives before the boot finished. */
  fail(e: unknown): void;
  readonly booted: boolean;
}

export function createBootGuard(onBootFailure: (e: unknown) => void, framesToBoot = 3): BootGuard {
  let frames = 0;
  let shown = false;
  return {
    frame() {
      frames++;
    },
    fail(e) {
      if (frames >= framesToBoot || shown) return;
      shown = true;
      onBootFailure(e);
    },
    get booted() {
      return frames >= framesToBoot;
    },
  };
}
