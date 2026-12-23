import { langFlag } from '../urlParams';
import { bootLanguage } from './bootLanguage';
import { localizeData } from './data';
import { setLanguage } from './index';

/**
 * The language, set before the rest of the game is loaded: `main.ts` imports this file first, so texts kept in constants and in the data
 * tables are already in the right language.
 */
let storage: Storage | undefined;
try {
  storage = window.localStorage;
} catch {
  storage = undefined;
}
const lang = bootLanguage(langFlag(), storage, navigator.language);
setLanguage(lang);
localizeData();
document.documentElement.lang = lang;
