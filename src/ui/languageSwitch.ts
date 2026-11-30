import { langFlag } from '../urlParams';
import type { Lang } from '../i18n/types';

/**
 * The "Language" row of the settings (slice 44, B1). Until the Polish is proofread (B5) the row only shows in dev builds or
 * when `?lang=` is on. B5 flips this one constant to put it in front of every player.
 */
export const LANGUAGE_SWITCH_PUBLIC = false;

export const languageSwitchVisible = (): boolean => LANGUAGE_SWITCH_PUBLIC || import.meta.env.DEV || langFlag() !== null;

/**
 * Where to go after the language was saved: the same page, so every Phaser text is rebuilt in the new language. When `?lang=` is on, or
 * the run is a sandbox that cannot save the choice, the flag itself is set to the new language so the reload keeps it.
 */
export function languageReloadUrl(href: string, to: Lang, sandbox: boolean): string {
  const url = new URL(href);
  if (url.searchParams.has('lang') || sandbox) url.searchParams.set('lang', to);
  return url.toString();
}

/** Saves the game (the scene writes it on `pagehide`), then reloads in the new language. */
export function reloadInLanguage(to: Lang, sandbox: boolean): void {
  window.dispatchEvent(new Event('pagehide'));
  const next = languageReloadUrl(location.href, to, sandbox);
  if (next === location.href) location.reload();
  else location.assign(next);
}
