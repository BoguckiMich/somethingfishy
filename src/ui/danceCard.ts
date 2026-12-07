import { FONT, FS, LINE } from '../font';
import { weatherSprite } from '../art/weatherArt';
import { danceChoices } from '../core/dance';
import type { WeatherId } from '../core/data/weather';
import { tr } from '../i18n';
import { sound } from '../audio/sound';
import { COLORS, el, openPanel, woodButton, type PanelHandle } from './panel';
import { spriteCanvas } from './spriteCanvas';

/**
 * Pajkel's weather dance cards (slice 46). The offer opens when she taps him holding one of each ingredient: he says what he could do, and she
 * picks "Weather dance" (gold) or "Just chat" (wood). The pick card lists the five weathers with their icons, the one on now greyed, and a
 * "Dance!" button that wakes up once she has picked one. Both close first, so the scene sees no open panel when their callback runs.
 */
export function showDanceOffer(onDance: () => void, onChat: () => void, onClose: () => void): PanelHandle {
  const panel: PanelHandle = openPanel(
    tr('dance.offerTitle'),
    (body) => {
      body.append(el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.cream};margin-bottom:10px`, tr('dance.offerLine')));
      const col = el('div', 'display:flex;flex-direction:column;gap:8px');
      col.append(
        woodButton(tr('dance.offerDance'), () => {
          panel.close();
          onDance();
        }),
        woodButton(tr('dance.offerChat'), () => {
          panel.close();
          onChat();
        }, { variant: 'wood' }),
      );
      body.append(col);
    },
    onClose,
  );
  return panel;
}

/** One weather row: the icon (4x), its name, "now" for the one already on. */
function weatherRow(id: WeatherId, picked: boolean, isCurrent: boolean, onPick: () => void): HTMLElement {
  const box = el(
    'button',
    `display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;margin:0 0 4px;padding:4px 8px;text-align:left;cursor:${isCurrent ? 'default' : 'pointer'};font:${FS.body}px/${LINE} ${FONT};color:${isCurrent ? COLORS.dim : COLORS.text};background:${picked ? COLORS.woodLight : '#2a1a12'};border:2px solid ${picked ? COLORS.gold : COLORS.outline}`,
  );
  box.type = 'button';
  box.dataset.weather = id;
  const icon = spriteCanvas(weatherSprite(id), 36);
  if (isCurrent) icon.style.opacity = '0.35';
  const label = el('div', 'flex:1;min-width:0', tr(`dance.weather.${id}`));
  box.append(icon, label);
  if (isCurrent) box.append(el('div', `font-size:${FS.small}px;color:${COLORS.dim}`, tr('dance.pickNow')));
  else {
    box.addEventListener('click', () => {
      sound.play('tap');
      onPick();
    });
  }
  return box;
}

/** The pick card: `current` is the weather on now (greyed, cannot be picked); `go` gets the weather she confirmed. */
export function showDancePick(current: WeatherId | undefined, go: (weather: WeatherId) => void, onClose: () => void): PanelHandle {
  let picked: WeatherId | undefined;
  const panel: PanelHandle = openPanel(
    tr('dance.pickTitle'),
    (body, _pinned, footer) => {
      body.append(el('div', `font-size:${FS.small}px;line-height:${LINE};color:${COLORS.cream};margin-bottom:8px`, tr('dance.pickNote')));
      for (const c of danceChoices(current)) {
        body.append(
          weatherRow(c.id, picked === c.id, c.current, () => {
            picked = c.id;
            panel.refresh();
          }),
        );
      }
      const pick = picked;
      const button = woodButton(
        tr('dance.pickGo'),
        () => {
          if (!pick) return;
          panel.close();
          go(pick);
        },
        pick ? { sfx: 'coin' } : { disabledReason: '' },
      );
      button.style.cssText += ';width:100%';
      footer.append(button);
      footer.style.cssText = 'margin-top:8px';
    },
    onClose,
    true,
    tr('dance.pickSub'),
  );
  return panel;
}
