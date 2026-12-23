import { tx } from '../i18n';
import { FS, LINE } from '../font';
import type { PlayerState } from '../core/inventory';
import { claimWeekly, weekDaysLeft, weeklyOf, weeklyText } from '../core/quests/weekly';
import { COLORS, el, woodButton } from './panel';
import { progressBar } from './progressBar';
import { rewardLine } from './rewardLine';

/** "Last day", "3 days left": how long the week's quest has to run (it resets on Monday). */
export function weekLeftText(today: string): string {
  const n = weekDaysLeft(today);
  return n <= 1 ? tx('Last day') : tx('{0} days left', n);
}

/**
 * The weekly quest (slice 33): a wide card at the top of the notice board's quest tab. Gold frame, "Weekly quest" and the days left, what is
 * asked, a progress bar, the reward (coins and the bait bundle) and Claim once it is done (then "Done"). Nothing when no weekly quest is rolled yet.
 */
export function weeklyCard(p: PlayerState, today: string, act: (next: PlayerState) => void): HTMLElement | null {
  const w = weeklyOf(p);
  if (!w) return null;
  const q = w.quest;
  const card = el('div', `margin:2px 0 10px;padding:8px 10px 10px;box-sizing:border-box;border:2px solid ${COLORS.border};background:${COLORS.outline};${q.claimed ? 'opacity:0.7' : ''}`);
  const head = el('div', 'display:flex;align-items:baseline;gap:8px');
  head.append(el('div', `flex:1;font-size:${FS.small}px;line-height:${LINE};color:${COLORS.gold}`, tx('Weekly quest')), el('div', `font-size:${FS.small}px;line-height:${LINE};color:${COLORS.dim}`, weekLeftText(today)));
  card.append(head, el('div', `margin-top:2px;font-size:${FS.body}px;line-height:${LINE};color:${COLORS.text}`, weeklyText(q)), progressBar(q.progress, q.target));
  const foot = el('div', 'display:flex;align-items:center;gap:8px;margin-top:8px');
  const reward = rewardLine(q.reward);
  reward.style.cssText += ';flex:1;min-width:0';
  foot.append(reward);
  if (q.claimed) foot.append(el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.dim}`, tx('Done')));
  else if (q.done) foot.append(woodButton(tx('Claim'), () => act(claimWeekly(p).player), { small: true, sfx: 'coin' }));
  card.append(foot);
  return card;
}
