import { describe, expect, it } from 'vitest';
import { languageReloadUrl } from './languageSwitch';

describe('languageReloadUrl', () => {
  it('reloads the same page when the choice is saved', () => {
    expect(languageReloadUrl('http://localhost:4176/', 'pl', false)).toBe('http://localhost:4176/');
    expect(languageReloadUrl('http://localhost:4176/?skipnames', 'en', false)).toBe('http://localhost:4176/?skipnames');
  });
  it('moves the ?lang= flag to the new language, keeping the other flags', () => {
    expect(languageReloadUrl('http://localhost:4176/?time=12&lang=pl&skipnames', 'en', false)).toBe('http://localhost:4176/?time=12&lang=en&skipnames=');  // URLSearchParams writes a bare flag as skipnames=; harmless
  });
  it('a sandbox cannot save the choice, so the flag carries it', () => {
    expect(languageReloadUrl('http://localhost:4176/?time=12', 'pl', true)).toBe('http://localhost:4176/?time=12&lang=pl');
  });
});
