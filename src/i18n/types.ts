import type { EN_STRINGS } from './en';

/** The languages the game can speak. English is the default for everybody until the Polish is proofread (B5). */
export type Lang = 'en' | 'pl';
export const LANGS: readonly Lang[] = ['en', 'pl'];
export const DEFAULT_LANG: Lang = 'en';
export const isLang = (v: unknown): v is Lang => v === 'en' || v === 'pl';

/** Plural forms of one entry, picked by `Intl.PluralRules(lang).select(n)`. EN needs one/other; PL gives one/few/many/other (a test enforces it). */
export interface Plural {
  one: string;
  few?: string;
  many?: string;
  other: string;
}

/** A table value: a line, a pool of lines (PL may have a different length, never empty) or a plural entry. */
export type Value = string | readonly string[] | Plural;

/** Grammatical cases a placeholder may name: `{water:gen}`. Bare `{water}` is the nominative. */
export type Case = 'nom' | 'gen' | 'dat' | 'acc' | 'inst' | 'loc';
export const CASES: readonly Case[] = ['nom', 'gen', 'dat', 'acc', 'inst', 'loc'];

type Kind<V> = V extends string ? string : V extends readonly string[] ? readonly string[] : Plural;

/** Every table has exactly the keys of EN, with values of the same kind: a missing or extra key fails `tsc`. */
export type Strings = { [K in keyof typeof EN_STRINGS]: Kind<(typeof EN_STRINGS)[K]> };
export type StringKey = keyof Strings;
type KeysOfKind<T> = { [K in StringKey]: Strings[K] extends T ? K : never }[StringKey];
/** Keys whose value is a line or a plural entry (read with `tr`). */
export type LineKey = KeysOfKind<string | Plural>;
/** Keys whose value is a pool of lines (read with `trList`). */
export type ListKey = KeysOfKind<readonly string[]>;

/** Polish of a text that is its own key (`pl/text`): a line, or plural forms picked by the first argument. */
export type Text = string | Plural;
