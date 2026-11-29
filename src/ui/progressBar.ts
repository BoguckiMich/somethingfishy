import { FS } from '../font';
import { COLORS, el } from './panel';

/** The progress bar of a quest: a gold fill, with the count inside on the right. */
export function progressBar(progress: number, target: number): HTMLElement {
  const track = el('div', `position:relative;height:22px;margin-top:4px;box-sizing:border-box;border:2px solid ${COLORS.outline};background:${COLORS.outline}`);
  const share = target > 0 ? Math.min(1, progress / target) : 0;
  track.append(el('div', `height:100%;width:${Math.round(share * 100)}%;background:${COLORS.gold}`));
  const shadow = ['1px 0', '-1px 0', '0 1px', '0 -1px'].map((o) => `${o} ${COLORS.outline}`).join(',');
  track.append(
    el(
      'div',
      `position:absolute;right:4px;top:0;bottom:0;display:flex;align-items:center;font-size:${FS.small}px;line-height:1;color:${COLORS.cream};text-shadow:${shadow}`,
      `${progress}/${target}`,
    ),
  );
  return track;
}
