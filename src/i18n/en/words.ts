import type { Value } from '../types';
import { derby } from './derby';

/**
 * English, area "words": the sentences the code used to build from pieces (quests, weekly quests, rewards, gear gates, checklist).
 * Plural entries are picked by `{n}`. English keeps its old output byte for byte (so "+1 coins" and "Catch 1 fish" stay as they were).
 * Noun phrases that need grammar (a species with its article, a bait name) come in as params from `src/i18n/grammar`.
 */
const same = (text: string) => ({ one: text, other: text });

export const words = {
  ...derby,
  // Daily quests ("Catch 3 roach", "Catch a fish at dusk"...). {fish} is "a perch" for 1, "roach" / "eels" for more.
  'quest.catchSpecies': { one: 'Catch {fish}', other: 'Catch {n} {fish}' },
  'quest.catchAny': same('Catch {n} fish'),
  'quest.catchDeep': same('Catch {n} fish in deep water'),
  'quest.sellCoins': same('Sell fish for {n} coins'),
  'quest.beatRecord': 'Beat a personal best',
  'quest.catchOnLure': { one: 'Catch a predator on a lure', other: 'Catch {n} predators on a lure' },
  'quest.atNight': { one: 'Catch a fish at night', other: 'Catch {n} fish at night' },
  'quest.atDawn': { one: 'Catch a fish at dawn', other: 'Catch {n} fish at dawn' },
  'quest.atDusk': { one: 'Catch a fish at dusk', other: 'Catch {n} fish at dusk' },
  // Weekly quests
  'weekly.species': same('Catch {n} different species'),
  'weekly.fish': same('Catch {n} fish'),
  'weekly.gold': { one: 'Catch a gold-star fish', other: 'Catch {n} gold-star fish' },
  'weekly.records': { one: 'Beat a personal best', other: 'Beat {n} personal bests' },
  'weekly.night': same('Catch {n} fish at night'),
  'weekly.river': same('Catch {n} fish at the River bend'),
  'weekly.lure': same('Catch {n} fish on a lure'),
  // Rewards: "+20 coins · +3 worms · +4 corn"
  'reward.coins': same('+{n} coins'),
  'reward.worms': same('+{n} worms'),
  'reward.join': ' · ',
  // Gear gates (the shop's lock line)
  'gate.where': 'Quiet Lake checklist: tap the car',
  'gate.bundleFallback': 'a checklist bundle',
  'gate.finishBundle': 'Finish {bundle} ({where})',
  'gate.mainBundles': { one: 'Finish a main bundle {have}/{n} ({where})', other: 'Finish {n} main bundles {have}/{n} ({where})' },
  'gate.seaBundles': { one: 'Unlocks after {n} sea checklist bundle ({have}/{n})', other: 'Unlocks after {n} sea checklist bundles ({have}/{n})' },
  'gate.quarryBundles': { one: 'Unlocks after {n} quarry checklist bundle ({have}/{n})', other: 'Unlocks after {n} quarry checklist bundles ({have}/{n})' },
  'gate.riverBundles': { one: 'Unlocks after {n} river checklist bundle ({have}/{n})', other: 'Unlocks after {n} river checklist bundles ({have}/{n})' },
  // Why a checklist slot's button is off
  'checklist.needMore': 'need {n} more',
  'checklist.findFossil': 'find a fossil first',
  'checklist.findPool': 'find something in a rock pool first',
  'checklist.notInBag': 'not in bag',
} satisfies Record<string, Value>;
