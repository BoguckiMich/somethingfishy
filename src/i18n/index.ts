import { DEFAULT_PROFILE, type Profile } from '../core/profile';
import { EN_STRINGS } from './en';
import { PL_STRINGS } from './pl';
import { PL_TEXT } from './pl/text';
import { DEFAULT_LANG, type Case, type Lang, type ListKey, type LineKey, type Plural, type StringKey, type Strings, type Value } from './types';

export { DEFAULT_LANG, LANGS, isLang, type Case, type Lang, type Plural, type Value, type StringKey, type LineKey, type ListKey } from './types';

/**
 * Player-facing text, in English or Polish (slice 44, B1). Pure: no Phaser, no DOM.
 *
 * New strings: add a key to `en/<area>.ts` AND `pl/<area>.ts`, read it with `tr(key, params)` (a line or a plural entry) or
 * `trList(key, params)` (a pool of lines). Placeholders in a value:
 *   {player}    her name (default Alex)          {companion}  his name (default Pajkel)
 *   {dog}       the dog (default Bestia)         {place}      the place now ("Quiet Lake", "River bend")
 *   {water}     the body of water ("the lake", "the river"; Polish "jezioro")
 *   and any key of the call's `params` ({n}, {max}, {target}...).
 * `{water:gen}` / `{place:loc}` name a case (nom gen dat acc inst loc); bare `{water}` is the nominative. English has one form for
 * every case. The names (`{player} {companion} {dog}`) are never inflected: a case suffix on them is ignored.
 * Unknown placeholders are left as they are, so a typo shows up on screen instead of vanishing.
 *
 * Text written in the code or the game data (fish facts, story, Pajkel's lines, panel labels) is its own key: `tx('Reach {0} m', n)` and
 * `fillText(text)` look the English up in `pl/text` (slice 64), and `localizeData` (`data.ts`) swaps the names in the data tables at boot.
 * A test fails when an English text has no Polish.
 */

// ---- Language ----------------------------------------------------------------------------------

let lang: Lang = DEFAULT_LANG;

/** The language of every `tr` call (set once at boot from the saved settings, or `?lang=`; a switch reloads the page). */
export function setLanguage(l: Lang): void {
  lang = l;
}

export const language = (): Lang => lang;

// ---- The text context --------------------------------------------------------------------------

/** The forms of one noun by case; a missing case falls back to the nominative (`place` / `water` of the context). */
export type CaseForms = Partial<Record<Case, string>>;

export interface TextContext extends Profile {
  place: string;
  water: string;
  /** Polish forms of `place` and `water`; English leaves them out (every case reads the same). */
  placeCases?: CaseForms;
  waterCases?: CaseForms;
}

export const DEFAULT_TEXT_CONTEXT: TextContext = { ...DEFAULT_PROFILE, place: 'Quiet Lake', water: 'the lake' };

/** "the lake" or "the river": what the player is standing at, by the place's background (English forms; see `places.ts` for Polish). */
export const WATER_BY_BACKGROUND: Record<'lake' | 'river' | 'quarry' | 'sea' | 'pond' | 'cave', string> = { cave: 'the cave lake', pond: 'the pond', lake: 'the lake', river: 'the river', quarry: 'the quarry', sea: 'the sea' };

let current: TextContext = DEFAULT_TEXT_CONTEXT;

/** The scene sets this whenever the names or the place change, so UI code can call `tr` without being handed the profile. */
export function setTextContext(ctx: TextContext): void {
  current = ctx;
}

export const textContext = (): TextContext => current;

// ---- Filling -----------------------------------------------------------------------------------

export type Params = Readonly<Record<string, string | number>>;

const PLACEHOLDER = /\{([A-Za-z][A-Za-z0-9]*)(?::(nom|gen|dat|acc|inst|loc))?\}/g;

function fillWith(template: string, ctx: Partial<TextContext>, params?: Params): string {
  if (!template.includes('{')) return template;
  return template.replace(PLACEHOLDER, (whole, name: string, kase: Case | undefined) => {
    if (params && Object.prototype.hasOwnProperty.call(params, name)) return String(params[name]);
    switch (name) {
      case 'player':
      case 'companion':
      case 'dog':
        return ctx[name] ?? whole; // names stay in the nominative, whatever case the template asks for
      case 'place':
        return (kase ? ctx.placeCases?.[kase] : undefined) ?? ctx.place ?? whole;
      case 'water':
        return (kase ? ctx.waterCases?.[kase] : undefined) ?? ctx.water ?? whole;
      default:
        return whole;
    }
  });
}

/** Fills `{player}`, `{companion}`, `{dog}`, `{place}` and `{water}` (with cases) from a context (a bare Profile fills the names only). */
export function fill(template: string, ctx: Partial<TextContext>): string {
  return fillWith(template, ctx);
}

/** The Polish of an English text of the code or the data; the text itself in English or when it has none. A plural entry goes by `n`. */
export function localText(text: string, n?: unknown): string {
  if (lang === 'en') return text;
  const v = Object.prototype.hasOwnProperty.call(PL_TEXT, text) ? PL_TEXT[text] : undefined;
  return v === undefined ? text : typeof v === 'string' ? v : pluralForm(v, n);
}

/** Text of the code or the data in the current language, filled from the current context and the optional params. */
export const fillText = (template: string, params?: Params): string => fillWith(localText(template), current, params);

/** Text written in the code, in the current language: `{0}`, `{1}` are the arguments (the first one also picks the plural form). */
export function tx(text: string, ...args: readonly (string | number)[]): string {
  const t = localText(text, args[0]).replace(/\{(\d)\}/g, (whole, i: string) => String(args[Number(i)] ?? whole));
  return fillWith(t, current);
}

// ---- Lookup ------------------------------------------------------------------------------------

const TABLES: Record<Lang, Readonly<Record<string, Value>>> = { en: EN_STRINGS as Strings, pl: PL_STRINGS };

const warned = new Set<string>();
function warnOnce(message: string): void {
  if (warned.has(message)) return;
  warned.add(message);
  if (import.meta.env?.DEV && typeof console !== 'undefined') console.warn(`[i18n] ${message}`);
}

/** The value of a key in the current language, or English when it is somehow missing there (and the key itself when it is nowhere). */
function lookup(key: string): Value | undefined {
  const own = (t: Readonly<Record<string, Value>>) => (Object.prototype.hasOwnProperty.call(t, key) ? t[key] : undefined);
  const v = own(TABLES[lang]);
  if (v !== undefined) return v;
  warnOnce(`missing "${key}" in ${lang}`);
  return own(TABLES.en);
}

const rules = new Map<Lang, Intl.PluralRules>();
function pluralRules(l: Lang): Intl.PluralRules {
  let r = rules.get(l);
  if (!r) {
    r = new Intl.PluralRules(l);
    rules.set(l, r);
  }
  return r;
}

/** The form of a plural entry for `n` in a language (`other` when the form is missing or `n` is not a number). */
export function pluralForm(p: Plural, n: unknown, l: Lang = lang): string {
  if (typeof n !== 'number' && typeof n !== 'string') return p.other;
  const num = Number(n);
  if (!Number.isFinite(num)) return p.other;
  const category = pluralRules(l).select(num);
  return (category === 'one' ? p.one : category === 'few' ? p.few : category === 'many' ? p.many : undefined) ?? p.other;
}

const isPlural = (v: Value): v is Plural => typeof v === 'object' && !Array.isArray(v);

/** Looks a key up in the current language (a line, or the plural form for `params.n`) and fills its placeholders. */
export function tr(key: LineKey, params?: Params): string {
  const v = lookup(key);
  if (v === undefined) return key;
  if (typeof v === 'string') return fillWith(v, current, params);
  if (isPlural(v)) return fillWith(pluralForm(v, params?.n), current, params);
  return fillWith(v[0] ?? key, current, params); // a list read as a line: its first entry
}

/** A pool of lines in the current language, each with its placeholders filled. */
export function trList(key: ListKey, params?: Params): string[] {
  const v = lookup(key);
  if (v === undefined) return [key];
  const lines = typeof v === 'string' ? [v] : isPlural(v) ? [v.other] : v;
  return lines.map((t) => fillWith(t, current, params));
}

/** True when the key exists in the table of that language (used by tests and by the dev warning). */
export const hasKey = (key: string, l: Lang = lang): boolean => Object.prototype.hasOwnProperty.call(TABLES[l], key);

/** "a" or "an" for a word, by its first letter (good enough for the English fish names). English only: Polish has no articles. */
export const article = (word: string): 'a' | 'an' => (/^[aeiou]/i.test(word.trim()) ? 'an' : 'a');

export type { StringKey as Key };
