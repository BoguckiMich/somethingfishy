import type { Value } from '../types';

/** Polish, area "settings". The language names are the same in every language: each is written in itself. */
export const settings = {
  'settings.language': 'Język: {name}',
  'settings.languageName.en': 'English',
  'settings.languageName.pl': 'Polski',
} satisfies Record<string, Value>;
