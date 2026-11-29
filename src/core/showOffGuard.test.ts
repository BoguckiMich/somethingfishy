import { describe, expect, it } from 'vitest';
import { showOffGuardMs } from './showOffGuard';

const base = { outcome: 'normal', tier: 'silver', unique: false } as const;

describe('showOffGuardMs', () => {
  it('is 400 ms for an ordinary catch', () => {
    expect(showOffGuardMs(base)).toBe(400);
    expect(showOffGuardMs({ ...base, tier: 'none' })).toBe(400);
    expect(showOffGuardMs({ ...base, tier: 'bronze' })).toBe(400);
  });
  it('is 1200 ms for a new species, a record, gold, a medal, a trophy or the legendary', () => {
    expect(showOffGuardMs({ ...base, outcome: 'newSpecies' })).toBe(1200);
    expect(showOffGuardMs({ ...base, outcome: 'newRecord' })).toBe(1200);
    expect(showOffGuardMs({ ...base, tier: 'gold' })).toBe(1200);
    expect(showOffGuardMs({ ...base, tier: 'medal' })).toBe(1200);
    expect(showOffGuardMs({ ...base, tier: 'none', unique: true })).toBe(1200);
  });
});
