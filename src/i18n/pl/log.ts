import type { Value } from '../types';

/** Polish, area "log": filter chips, mastery and the rod line (slice 45). B5: proofread. */
export const log = {
  'log.filterAll': 'Wszystkie',
  'log.filterMissing': 'Brakujące',
  'log.filterNow': 'Teraz',
  'log.emptyNow': 'Teraz tu nic nie bierze. Spróbuj o innej porze dnia.',
  'log.emptyMissing': 'Każda ryba stąd jest już w dzienniku!',
  'log.crowns': 'Korony {n}/{m}',
  'log.mastered': 'Mistrzostwo',
  'log.masteryHead': 'Mistrzostwo:',
  'log.masteryGoldDone': 'złoto jest',
  'log.masteryGoldTodo': 'brak złota',
  'log.masteryCaught': 'złowiono {n}/{m}',
  'log.rodTooShort': 'Twoja wędka jeszcze tak daleko nie sięga.',
  'log.back': 'Wróć',
  'log.prev': 'Wstecz',
  'log.next': 'Dalej',
} satisfies Record<string, Value>;
