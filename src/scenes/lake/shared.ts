import { DOCK } from '../../art/layout';
import { ALEX_CENTRE_X, ALEX_FEET_Y, ALEX_HAND } from '../../art/characters';
import { HUD_BUTTON } from '../../art/glasshouseLayout';

/** Numbers and small things more than one part of the lake scene needs. */

/** How long the float dips for a nibble. */
export const NIBBLE_ANIM_MS = 260;

export const TOAST_MS = 1800;

export const TEXT = '#fff6e4';

export const ALERT = '#ffd35a';

/** The top left corner of Alex's frame: her middle stays at x 208, her soles on the dock's edge. */
export const ALEX_POS = { x: 208 - ALEX_CENTRE_X, y: DOCK.y + 28 - ALEX_FEET_Y };

export const ROD_HAND = { x: ALEX_POS.x + ALEX_HAND.x, y: ALEX_POS.y + ALEX_HAND.y };

/** The glasshouse button (slice 47): top right, a 44 x 44 finger target (art/glasshouseLayout.ts); it is drawn like the bottom bar's buttons. */
export const GLASS_BTN = HUD_BUTTON;
