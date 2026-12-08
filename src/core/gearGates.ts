import { bundleById, bundleDone, bundlesOf, doneCount } from './checklist/checklist';
import { CHECKLISTS } from './data/checklist';
import { GEAR_GATES, type GearGate } from './data/gearGates';
import type { PlayerState } from './inventory';
import { tr } from '../i18n';

/** Finished checklist bundles (all of them, Duck Tax and Petrol Money too). */
export const bundlesDone = (p: PlayerState): number => doneCount(p);

/** What an item waits for (undefined = open from the start). */
export const gateFor = (itemId: string): GearGate | undefined => GEAR_GATES[itemId];

/** Finished bundles that count toward a gate of the `count` kind. A place without a checklist of its own (the sea until slice 51c) counts 0: `checklistFor` would give it the lake's. */
const countedDone = (gate: { excluding: readonly string[]; place?: string }, p: PlayerState): number =>
  gate.place && !CHECKLISTS.some((c) => c.id === gate.place) ? 0 : bundlesOf(gate.place).filter((b) => !gate.excluding.includes(b.id) && bundleDone(p, b.id)).length;

/** Can this item be bought now? Only the shop asks: gear already owned stays owned and usable whatever the gate says. */
export function gearUnlocked(itemId: string, p: PlayerState): boolean {
  const gate = gateFor(itemId);
  if (!gate) return true;
  return 'bundle' in gate ? bundleDone(p, gate.bundle) : countedDone(gate, p) >= gate.count;
}

/** Where the checklist is, said on every lock line: the car opens the road map, which has the Quiet Lake checklist button. */
export const checklistWhere = (): string => tr('gate.where');

/** The lock line of a shop card: "Finish The Bottom of Things (Quiet Lake checklist: tap the car)", or the same for "a main bundle (0/1)". */
export function gateText(itemId: string, p: PlayerState): string {
  const gate = gateFor(itemId);
  if (!gate) return '';
  if ('bundle' in gate) return tr('gate.finishBundle', { bundle: bundleById(gate.bundle)?.name ?? tr('gate.bundleFallback'), where: checklistWhere() });
  const have = Math.min(gate.count, countedDone(gate, p));
  if (gate.place) return tr(gate.place === 'sea-pier' ? 'gate.seaBundles' : gate.place === 'old-quarry' ? 'gate.quarryBundles' : 'gate.riverBundles', { n: gate.count, have });
  return tr('gate.mainBundles', { n: gate.count, have, where: checklistWhere() });
}

/** Shop gear that finishing this bundle just opened (called right after it is handed in): its own bundle gate, or a count gate it just reached. */
export function gearOpenedBy(bundleId: string, p: PlayerState): string[] {
  return Object.entries(GEAR_GATES)
    .filter(([id, gate]) => ('bundle' in gate ? gate.bundle === bundleId : bundlesOf(gate.place).some((b) => b.id === bundleId) && !gate.excluding.includes(bundleId) && countedDone(gate, p) === gate.count) && gearUnlocked(id, p))
    .map(([id]) => id);
}
