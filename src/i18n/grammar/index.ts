import { language, type Lang } from '../index';
import { EN_GRAMMAR } from './en';
import { PL_GRAMMAR } from './pl';
import type { Grammar } from './types';

export type { Grammar } from './types';

const BY_LANG: Record<Lang, Grammar> = { en: EN_GRAMMAR, pl: PL_GRAMMAR };

/** The grammar builders of a language (default: the current one). The exported builders in `core/` delegate here. */
export const grammarOf = (l: Lang = language()): Grammar => BY_LANG[l];
