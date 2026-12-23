import { DOCK } from '../../art/layout';
import { ALEX_FEET_Y, ALEX_HAND } from '../../art/characters';
import { HUD_BUTTON } from '../../art/glasshouseLayout';

/** Numbers and small things more than one part of the lake scene needs. */

/** The lugworm dig (slice 51e): how long the spade goes in and out. */
export const DIG_MS = 1600;

export const TOAST_MS = 1800;

export const TEXT = '#fff6e4';

export const ALERT = '#ffd35a';

export const ALEX_POS = { x: 192, y: DOCK.y + 28 - ALEX_FEET_Y };

export const ROD_HAND = { x: ALEX_POS.x + ALEX_HAND.x, y: ALEX_POS.y + ALEX_HAND.y };

/** The glasshouse button (slice 47): top right, a 44 x 44 finger target (art/glasshouseLayout.ts); it is drawn like the bottom bar's buttons. */
export const GLASS_BTN = HUD_BUTTON;
