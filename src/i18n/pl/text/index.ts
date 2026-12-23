import type { Text } from '../../types';
import { dataText } from './data';
import { fishText } from './fish';
import { pajkelText } from './pajkel';
import { story } from './story';
import { uiText } from './ui';

/** Polish by the English text itself (slice 64): everything the code and the game data say that has no key in the area tables. */
export const PL_TEXT: Readonly<Record<string, Text>> = { ...uiText, ...dataText, ...fishText, ...pajkelText, ...story };
