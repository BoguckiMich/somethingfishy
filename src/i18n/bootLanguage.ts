import { SAVE_KEY } from '../core/save';
import { loadSoundSettings, SOUND_SETTINGS_KEY } from '../core/soundSettings';
import type { Lang } from './types';

/**
 * The language to start in: the dev flag `?lang=` wins, then the saved choice. A device with no game and no settings yet speaks Polish
 * when the phone does, and English otherwise.
 */
export function bootLanguage(flag: Lang | null, storage: Pick<Storage, 'getItem'> | undefined, phone: string | undefined): Lang {
  if (flag) return flag;
  if (storage && storage.getItem(SOUND_SETTINGS_KEY) === null && storage.getItem(SAVE_KEY) === null && /^pl\b/i.test(phone ?? '')) return 'pl';
  return loadSoundSettings(storage).lang;
}
