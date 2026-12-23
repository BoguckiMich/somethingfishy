import { FS, LINE } from '../font';
import { formatCooldown, napOptions, napPrimaryId, type NapOption } from '../core/bedtime';
import { formatClock } from '../core/clock';
import { fillText, tx } from '../i18n';
import { COLORS, el, openPanel, woodButton, type PanelHandle } from './panel';

/**
 * The nap card (slice 16), opened by tapping the car in the daytime: "Nap until..." with one
 * button per time (Dawn, Day, Dusk, Night, and Deep night with the night kit). Free. `pick` gets the
 * chosen option; the card closes first so the scene sees no open panel. The subtitle gives the time now
 * (`minute`); the next sensible time is the one gold button, the rest are wood (slice 22b).
 */
export function showNapCard(kit: boolean, pick: (o: NapOption) => void, onClose: () => void, minute = 12 * 60, cooldownLeft: () => number = () => 0): PanelHandle {
  const primary = napPrimaryId(minute);
  // After a nap they rest a little (balance A2): the buttons wait and a kind line counts down. The scene refreshes the card each second
  // (game time, so it also runs when stepped) and the buttons come on at 0.
  const panel: PanelHandle = openPanel(
    tx('Nap until...'),
    (body) => {
      const left = cooldownLeft();
      body.append(
        el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.cream};margin-bottom:8px`, left > 0 ? tx('They are still waking up. Another nap in {0}.', formatCooldown(left)) : fillText('{companion} and {dog} rest in the car.')),
      );
      const col = el('div', 'display:flex;flex-direction:column;gap:8px');
      for (const o of napOptions(kit)) {
        col.append(
          woodButton(
            o.label,
            () => {
              panel.close();
              pick(o);
            },
            left > 0 ? { variant: 'wood', disabledReason: formatCooldown(left) } : { variant: o.id === primary ? 'gold' : 'wood' },
          ),
        );
      }
      body.append(col);
    },
    onClose,
    true,
    tx("It's {0} now", formatClock(minute)),
  );
  return panel;
}
