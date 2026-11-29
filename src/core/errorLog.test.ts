import { describe, expect, it, vi } from 'vitest';
import { ERROR_LOG_MAX, MSG_MAX, STACK_LINES, addEntry, createBootGuard, describeError, formatDiagnostic, formatErrorLog, makeEntry, normalizeErrorLog, parseErrorLog, serializeErrorLog } from './errorLog';

describe('error log', () => {
  it('describes errors, strings and odd throws', () => {
    expect(describeError(new Error('boom')).msg).toBe('boom');
    expect(describeError('plain')).toEqual({ msg: 'plain' });
    expect(describeError({ message: 'obj' }).msg).toBe('obj');
    expect(describeError(undefined).msg).toBe('undefined');
    expect(describeError(Object.create(null)).msg.length).toBeGreaterThan(0);
  });

  it('caps the message, the stack length and the stack lines', () => {
    const e = new Error('x'.repeat(1000));
    e.stack = Array.from({ length: 30 }, (_, i) => `at line${i}`).join('\n');
    const entry = makeEntry('error', e, 1000.7);
    expect(entry.msg.length).toBeLessThanOrEqual(MSG_MAX);
    expect(entry.stack?.split('\n').length).toBeLessThanOrEqual(STACK_LINES);
    expect(entry.t).toBe(1000);
  });

  it('keeps only the last 50 entries', () => {
    let log: ReturnType<typeof normalizeErrorLog> = [];
    for (let i = 0; i < 120; i++) log = addEntry(log, makeEntry('error', `e${i}`, i));
    expect(log).toHaveLength(ERROR_LOG_MAX);
    expect(log[0].msg).toBe('e70');
    expect(log[log.length - 1].msg).toBe('e119');
  });

  it('round-trips through text and survives garbage', () => {
    const log = addEntry([], makeEntry('promise', new Error('a'), 5));
    expect(parseErrorLog(serializeErrorLog(log))).toEqual(log);
    expect(parseErrorLog('{nope')).toEqual([]);
    expect(parseErrorLog(null)).toEqual([]);
    expect(normalizeErrorLog([{ t: NaN, msg: 'x' }, { t: 1, msg: 5 }, null, 'x', { t: 2, msg: 'ok' }])).toEqual([{ t: 2, kind: 'error', msg: 'ok' }]);
    expect(normalizeErrorLog(Array.from({ length: 200 }, (_, i) => ({ t: i, msg: 'm' })))).toHaveLength(ERROR_LOG_MAX);
  });

  it('formats a log and a diagnostic block', () => {
    expect(formatErrorLog([])).toContain('no errors');
    const log = [makeEntry('error', new Error('bad'), Date.UTC(2026, 10, 29))];
    const text = formatDiagnostic({ version: '1.2', buildDate: '2026-11-29', userAgent: 'UA', screen: '360x640', renderScale: 3, place: 'quiet-lake', now: 0 }, log);
    for (const part of ['Version: 1.2', 'UA', '360x640', 'render scale 3', 'quiet-lake', '2026-11-29T00:00:00.000Z [error] bad', 'Errors (1)']) expect(text).toContain(part);
  });
});

describe('boot guard', () => {
  it('reports a failure only before the first frames, once', () => {
    const cb = vi.fn();
    const g = createBootGuard(cb, 3);
    g.fail('early');
    g.fail('again');
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb).toHaveBeenCalledWith('early');
  });

  it('stays quiet during normal play', () => {
    const cb = vi.fn();
    const g = createBootGuard(cb, 3);
    g.frame();
    g.frame();
    expect(g.booted).toBe(false);
    g.frame();
    expect(g.booted).toBe(true);
    g.fail('mid-game');
    expect(cb).not.toHaveBeenCalled();
  });
});

describe('absurd timestamps', () => {
  it('are clamped so formatErrorLog never throws', () => {
    const log = normalizeErrorLog([{ t: 1e20, kind: 'error', msg: 'x' }, { t: -1e20, msg: 'y' }]);
    expect(() => formatErrorLog(log)).not.toThrow();
    expect(log[0].t).toBe(8.64e15);
    expect(log[1].t).toBe(-8.64e15);
  });
});
