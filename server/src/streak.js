import { addDays } from './dates.js';

/**
 * Sequência atual a partir de um conjunto de datas concluídas.
 * - Se fez hoje: conta de hoje para trás.
 * - Se não fez hoje mas fez ontem: a sequência ainda está "viva" (conta de ontem para trás).
 * - Se não fez nem ontem nem hoje: 0.
 */
export function currentStreak(doneDates, todayStr) {
  const set = doneDates instanceof Set ? doneDates : new Set(doneDates);
  let cursor = set.has(todayStr) ? todayStr : addDays(todayStr, -1);
  let count = 0;
  while (set.has(cursor)) {
    count += 1;
    cursor = addDays(cursor, -1);
  }
  return count;
}

/** Maior sequência de dias consecutivos no histórico. */
export function bestStreak(doneDates) {
  const sorted = [...new Set(doneDates)].sort();
  let best = 0;
  let run = 0;
  let prev = null;
  for (const d of sorted) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    if (run > best) best = run;
    prev = d;
  }
  return best;
}
