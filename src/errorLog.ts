/**
 * Browser side of the local error log (slice 38): feeds the pure ring buffer (core/errorLog.ts) from
 * window.onerror / unhandledrejection, keeps it in localStorage, and builds / copies the diagnostic text.
 * Nothing here touches the network.
 */
import { ERROR_LOG_KEY, addEntry, formatDiagnostic, makeEntry, parseErrorLog, serializeErrorLog, type ErrorEntry } from './core/errorLog';
import { SAVE_KEY, parseSave } from './core/save';
import { renderScale } from './renderScale';

function store(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export function readErrorLog(): ErrorEntry[] {
  try {
    return parseErrorLog(store()?.getItem(ERROR_LOG_KEY));
  } catch {
    return [];
  }
}

/** Adds one entry to the stored log. Never throws (a full or missing storage just loses the entry). */
export function logError(kind: string, e: unknown): void {
  try {
    const next = addEntry(readErrorLog(), makeEntry(kind, e, Date.now()));
    store()?.setItem(ERROR_LOG_KEY, serializeErrorLog(next));
  } catch {
    // ignore: the log is best effort
  }
}

let installed = false;

/** Hooks window error and unhandled rejections; `onAny` also hears every uncaught error (the boot guard uses it). Rejected promises are only
 * logged: a stray one (audio, the service worker) must never put the boot card over a game that runs. */
export function installErrorLog(onAny?: (e: unknown) => void): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('error', (ev) => {
    const e = ev.error ?? ev.message;
    logError('error', e);
    onAny?.(e);
  });
  window.addEventListener('unhandledrejection', (ev) => {
    logError('promise', ev.reason);
  });
}

/** The place she is at, read from the stored save (so the error screens need no scene). */
function placeFromSave(): string {
  try {
    const text = store()?.getItem(SAVE_KEY);
    if (!text) return 'quiet-lake';
    const r = parseSave(text);
    return r.ok ? (r.save.player.place ?? 'quiet-lake') : 'unreadable save';
  } catch {
    return 'unknown';
  }
}

/** The text block "Copy diagnostic log" puts on the clipboard. */
export function buildDiagnosticText(): string {
  let scale = 1;
  try {
    scale = renderScale();
  } catch {
    // ignore
  }
  return formatDiagnostic(
    {
      version: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev',
      buildDate: typeof __BUILD_DATE__ === 'string' ? __BUILD_DATE__ : 'unknown',
      userAgent: navigator.userAgent,
      screen: `${window.innerWidth}x${window.innerHeight} @${window.devicePixelRatio || 1}x`,
      renderScale: scale,
      place: placeFromSave(),
      now: Date.now(),
    },
    readErrorLog(),
  );
}

/**
 * Copies text: the clipboard API when there is one, else a temporary selected textarea and execCommand.
 * Resolves true when something was copied.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (window.isSecureContext && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the textarea
  }
  const t = document.createElement('textarea');
  t.value = text;
  t.setAttribute('readonly', '');
  t.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;user-select:text;-webkit-user-select:text';
  document.body.append(t);
  try {
    t.focus();
    t.select();
    t.setSelectionRange(0, text.length);
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    t.remove();
  }
}
