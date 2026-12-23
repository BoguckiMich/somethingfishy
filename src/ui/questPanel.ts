import { inSeason } from '../core/christmas/season';
import { FS, LINE } from '../font';
import { journalIconSprite } from '../art/journalIconArt';
import { journalChapterCount, journalEntries, journalGroups, journalHasNew, journalTotal, markJournalLooked, storyOf, type JournalEntry } from '../core/story/story';
import { checklistFor } from '../core/data/checklist';
import { locationById } from '../core/data/locations';
import { keepSignature } from './bottleCard';
import { spriteCanvas } from './spriteCanvas';
import { claimQuest, questText, questsOf, rerollQuest, canReroll, type Quest } from '../core/quests/quests';
import type { PlayerState } from '../core/inventory';
import { fishIconSprite } from '../art/fishArt';
import { speciesById } from '../core/data/fish';
import { fishCanvas } from './logPanel';
import { COLORS, el, openPanel, woodButton, type PanelHandle } from './panel';
import { shopTab, type PlayerStore } from './bagShop';
import { rewardLine } from './rewardLine';
import { progressBar } from './progressBar';
import { weeklyCard } from './weeklyCard';
import { derbyCard } from './derbyPanels';
import { hourLocal } from '../localDate';
import { unknownHints } from '../core/rare';
import { locationOf } from '../core/place';
import { fillText, tr, tx } from '../i18n';
import { placeLabel } from '../i18n/places';
import { compassLine, type CompassRow } from '../core/story/compass';

/** What the quest panel needs: the player (read and written back) and today's date. */
export interface QuestStore extends PlayerStore {
  today(): string;
  /** Today's fish (slice 19), if any. */
  fotdId(): string | undefined;
  /** Opens the Quiet Lake checklist (the quest panel closes first); `done` of `total` bundles shows on the button. */
  openChecklist(): void;
  /** Starts the table contest (slice 65). */
  openTable(): void;
  checklist(): { done: number; total: number };
  /** The road to the river is fixed (the checklist is done): the last journal page. */
  roadFixed(): boolean;
  /** The story compass rows (slice 42): the next chapter per reachable place, the current place first. */
  compass(): CompassRow[];
  /** The names the thoughts are signed with. */
  names(): { alex: string; paj: string };
}

/** The player's own fold choice for the daily quests this session (undefined = the default rule). */
let foldChoice: boolean | undefined;

/** Folded once every quest of the day is claimed (and there is at least one), else open. */
export function defaultFolded(list: readonly { claimed: boolean }[]): boolean {
  return list.length > 0 && list.every((q) => q.claimed);
}

export type NoticeTab = 'quests' | 'story';

/** The top block: today's fish. Its sprite sits beside the name only, not beside the whole block. */
function fotdRow(id: string): HTMLElement | undefined {
  const sp = speciesById(id);
  if (!sp) return undefined;
  const row = el('div', `padding:6px 0 8px;border-bottom:2px solid ${COLORS.woodLight};font-size:${FS.body}px;line-height:${LINE}`);
  const nameRow = el('div', 'display:flex;align-items:center;gap:8px');
  const pic = el('div', 'flex:none;width:40px;display:flex;align-items:center;justify-content:center');
  pic.append(fishCanvas(fishIconSprite(id), 40, 2));
  nameRow.append(pic, el('div', `color:${COLORS.text}`, sp.name));
  row.append(
    el('div', `color:${COLORS.gold}`, tx('Fish of the day')),
    nameRow,
    el('div', `font-size:${FS.small}px;color:${COLORS.cream}`, tx('bites more, sells x2')),
  );
  return row;
}

const bar = (q: Quest): HTMLElement => progressBar(q.progress, q.params.target);

function questRow(p: PlayerState, i: number, today: string, act: (next: PlayerState) => void): HTMLElement {
  const quests = questsOf(p);
  const q = quests.list[i];
  const row = el('div', `padding:8px 0;border-bottom:1px solid ${COLORS.woodLight};${q.claimed ? 'opacity:0.55' : ''}`);
  row.append(el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.text}`, questText(q)), bar(q));
  const foot = el('div', 'display:flex;align-items:center;gap:8px;margin-top:6px');
  const reward = rewardLine(q.reward);
  reward.style.cssText += ';flex:1;min-width:0';
  foot.append(reward);
  if (q.claimed) {
    foot.append(el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.dim}`, tx('Done')));
  } else if (q.done) {
    foot.append(woodButton(tx('Claim'), () => act(claimQuest(p, i).player), { small: true, sfx: 'coin' }));
  } else if (canReroll(quests, i, today)) {
    foot.append(woodButton(tx('Reroll'), () => act(rerollQuest(p, i, today).player), { small: true, variant: 'wood' }));
  }
  row.append(foot);
  return row;
}

/** A journal page: the picture, the note or description, and the thought in italics under the thinker's name. */
function journalRow(e: JournalEntry, names: { alex: string; paj: string }): HTMLElement {
  const row = el('div', `display:flex;gap:8px;align-items:flex-start;padding:8px 0;border-bottom:1px solid ${COLORS.woodLight}`);
  const icon = journalIconSprite(e.icon);
  const scale = Math.max(1, Math.min(3, Math.floor(44 / icon.width), Math.floor(36 / icon.height)));
  const pic = el('div', 'flex:none;width:44px;height:36px;display:flex;align-items:center;justify-content:center');
  pic.append(spriteCanvas(icon, icon.width * scale));
  const col = el('div', 'flex:1;min-width:0');
  col.append(el('div', `font-size:${FS.small}px;line-height:${LINE};color:${COLORS.text}`, keepSignature(fillText(e.text))));
  const thought = el('div', `margin-top:4px;font-size:${FS.small}px;line-height:${LINE};color:${COLORS.cream}`);
  thought.append(el('span', `color:${COLORS.gold}`, `${e.by === 'alex' ? names.alex : names.paj}: `), el('span', 'font-style:italic;font-synthesis:style', fillText(e.thought)));
  col.append(thought);
  row.append(pic, col);
  return row;
}

/** "What's next" (slice 42): one compact row per reachable place, above the journal pages. Readable cream text, never the dim colour. */
function compassBlock(rows: readonly CompassRow[]): HTMLElement {
  const box = el('div', `margin:2px 0 8px;padding:6px 8px;border:2px solid ${COLORS.woodLight};background:${COLORS.outline}`);
  box.append(el('div', `font-size:${FS.small}px;line-height:${LINE};color:${COLORS.gold}`, tr('compass.title')));
  rows.forEach((r, i) => {
    const row = el('div', `padding:4px 0;${i > 0 ? `border-top:1px solid ${COLORS.woodLight}` : ''}`);
    row.append(
      el('div', `font-size:${FS.small}px;line-height:${LINE};color:${COLORS.text}`, locationById(r.place).name),
      el('div', `font-size:${FS.small}px;line-height:${LINE};color:${COLORS.cream}`, compassLine(r, (id) => placeLabel(id, locationById(id).name))),
    );
    box.append(row);
  });
  return box;
}

/** The notice board: Quests (today's quests with progress, Claim (gold) and the one free Reroll (wood)) and Story (the journal, slice 22d). */
export function showQuestPanel(store: QuestStore, onClose: () => void, startTab: NoticeTab = 'quests'): PanelHandle {
  let tab: NoticeTab = startTab;
  // Decided once when the board opens, so claiming the last quest does not fold it under her finger.
  let folded = foldChoice ?? defaultFolded(questsOf(store.get()).list);
  const panel: PanelHandle = openPanel(
    tx('Notice board'),
    (body, pinned) => {
      // The tabs; a dot on Story while a page is new (opening the tab reads it).
      const road = store.roadFixed();
      if (tab === 'story' && journalHasNew(storyOf(store.get()), road)) store.set({ ...store.get(), story: markJournalLooked(storyOf(store.get()), road) });
      const fresh = tab !== 'story' && journalHasNew(storyOf(store.get()), road);
      const tabs = el('div', 'display:flex;gap:4px;margin:2px 0 6px');
      const storyTab = shopTab(tx('Story'), tab === 'story', () => {
        tab = 'story';
        panel.refresh(true);
      });
      if (fresh) {
        storyTab.style.position = 'relative';
        storyTab.append(el('span', `position:absolute;top:6px;right:8px;width:8px;height:8px;background:${COLORS.gold};border:2px solid ${COLORS.outline}`));
        storyTab.setAttribute('aria-label', tx('Story, new page'));
      }
      tabs.append(
        shopTab(tx('Quests'), tab === 'quests', () => {
          tab = 'quests';
          panel.refresh(true);
        }),
        storyTab,
      );
      pinned.append(tabs);
      if (tab === 'story') {
        const entries = journalEntries(storyOf(store.get()), road);
        const compass = store.compass();
        if (compass.length > 0) body.append(compassBlock(compass));
        if (entries.length === 0) {
          body.append(el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.cream};padding:6px 0`, tr('common.noPagesYet')));
          return;
        }
        const names = store.names();
        // The pages of this place first, then the other place's, each under a small heading once there are two.
        const groups = journalGroups(entries, locationOf(store.get()).storyPlaceId ?? 'quiet-lake');
        for (const g of groups) {
          if (groups.length > 1) body.append(el('div', `margin-top:8px;font-size:${FS.small}px;line-height:${LINE};color:${COLORS.gold};border-bottom:2px solid ${COLORS.woodLight}`, locationById(g.place).name));
          g.entries.forEach((e) => body.append(journalRow(e, names)));
        }
        const close = el('div', 'margin-top:10px');
        close.append(woodButton(tx('Close'), () => panel.close(), { variant: 'wood' }));
        body.append(close);
        return;
      }
      // The table contest (slice 65) comes first at Christmas, when the phone goes round the table, and last for the rest of the year.
      const contest = woodButton(tr('table.open'), () => {
        panel.close();
        store.openTable();
      }, { variant: 'wood' });
      contest.style.cssText += ';width:100%;margin:2px 0 8px';
      const festive = inSeason(store.today());
      if (festive) body.append(contest);
      const p = store.get();
      const quests = questsOf(p);
      const today = store.today();
      const act = (next: PlayerState) => {
        store.set(next);
        panel.refresh();
      };
      // The weekly quest (slice 33): a wide card right under the tabs, above everything else.
      const weekly = weeklyCard(p, today, act);
      if (weekly) body.append(weekly);
      // The checklist entry sits right under the tabs so it never hides below the quests (fix/board-and-car).
      // Each place has its own checklist (slice 25e); each place's rumours are its own trophies' (slice 25f).
      const here = locationOf(p);
      const cl = store.checklist();
      const clRow = el('div', 'margin:2px 0 8px');
      const clBtn = woodButton(`${checklistFor(here.checklistId ?? undefined).label} ${cl.done}/${cl.total}`, () => {
        panel.close();
        store.openChecklist();
      }, { variant: 'wood' });
      clBtn.style.width = '100%';
      clRow.append(clBtn);
      if (here.checklistId !== null) body.append(clRow);
      const fid = store.fotdId();
      const frow = fid ? fotdRow(fid) : undefined;
      if (frow) body.append(frow);
      // Daily quests: a foldable section. Folded by default once all of today's are claimed; her own toggle wins for the session.
      const claimed = quests.list.filter((q) => q.claimed).length;
      const ready = quests.list.some((q) => q.done && !q.claimed);
      const head = el(
        'button',
        `display:flex;align-items:center;gap:8px;width:100%;min-height:44px;margin-top:6px;padding:0 10px;box-sizing:border-box;border:2px solid ${COLORS.outline};background:${COLORS.woodLight};cursor:pointer;text-align:left;font-family:inherit;font-size:${FS.body}px;line-height:${LINE};color:${COLORS.text}`,
      );
      head.type = 'button';
      head.setAttribute('aria-expanded', String(!folded));
      head.append(el('span', `color:${COLORS.gold}`, folded ? '>' : 'v'), el('span', 'flex:1', tx('Daily quests ({0}/{1})', claimed, quests.list.length)));
      if (ready) head.append(el('span', `color:${COLORS.gold}`, tx('Claim!')));
      head.addEventListener('click', () => {
        folded = !folded;
        foldChoice = folded;
        panel.refresh();
      });
      body.append(head);
      if (!folded) {
        if (quests.list.length === 0) {
          body.append(el('div', `font-size:${FS.body}px;line-height:${LINE};color:${COLORS.cream};padding:6px 0`, tx('No quests today.')));
        }
        quests.list.forEach((_, i) => body.append(questRow(p, i, today, act)));
        const rerollNote = quests.list.some((_, i) => canReroll(quests, i, today)) ? tx('1 free reroll today') : quests.rerollUsed ? tx('Reroll used today') : '';
        if (rerollNote) body.append(el('div', `font-size:${FS.small}px;line-height:${LINE};color:${COLORS.cream};margin-top:8px`, rerollNote));
        body.append(el('div', `font-size:${FS.small}px;line-height:${LINE};color:${COLORS.dim};margin-top:${rerollNote ? 2 : 8}px`, tx('New quests at midnight')));
      }
      // The weekend derby (slice 62b), with the ribbons kept: after the day's quests, so they are never pushed out of sight.
      const derby = derbyCard(p, today, hourLocal(), () => panel.refresh());
      if (derby) body.append(derby);
      // Rumours (slice 23d): the half-hints of the rare fish she has not caught yet, pinned as one more note.
      // At the river (slice 25f) they are the river trophies' rumours; a place without trophies has none.
      const rumours = unknownHints(p.log, here.id, p.baitSpade === true);
      if (rumours.length > 0) {
        const note = el('div', `margin-top:12px;padding:8px;border:2px solid ${COLORS.woodLight};background:${COLORS.outline}`);
        note.append(el('div', `font-size:${FS.small}px;line-height:${LINE};color:${COLORS.gold};margin-bottom:4px`, tx('Rumours')));
        for (const h of rumours) note.append(el('div', `font-size:${FS.small}px;line-height:${LINE};color:${COLORS.cream};padding:2px 0`, `- ${h.text}`));
        body.append(note);
      }
      // W.'s note from the hut about the spinning rod (slice 32): the River bend's board carries it (the hut has no tappable note).
      if (here.id === 'river-bend') {
        const w = el('div', `margin-top:12px;padding:8px;border:2px solid ${COLORS.woodLight};background:${COLORS.outline}`);
        w.append(el('div', `font-size:${FS.small}px;line-height:${LINE};color:${COLORS.gold};margin-bottom:4px`, tx('Pinned by the hut')), el('div', `font-size:${FS.small}px;line-height:${LINE};color:${COLORS.cream}`, tr('common.spinNoteW')));
        body.append(w);
      }
      if (!festive) body.append(contest);
      const close = el('div', 'margin-top:10px');
      close.append(woodButton(tx('Close'), () => panel.close(), { variant: 'wood' }));
      body.append(close);
    },
    onClose,
    true,
    () => {
      if (tab !== 'story') return '';
      const place = locationOf(store.get()).storyPlaceId ?? 'quiet-lake';
      return tx('{0}: chapter {1} of {2}', locationById(place).name, journalChapterCount(storyOf(store.get()), store.roadFixed(), place), journalTotal(place));
    },
  );
  return panel;
}
