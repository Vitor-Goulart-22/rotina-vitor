import { addDays, daysInMonth, diffDays, maxDate, weekday } from './dates.js';

export const RULE_TYPES = ['interval', 'weekly', 'monthly'];

export function validateRule(ruleType, ruleValue) {
  const v = Number(ruleValue);
  if (!RULE_TYPES.includes(ruleType)) return 'Tipo de recorrência inválido.';
  if (!Number.isInteger(v)) return 'Valor da recorrência inválido.';
  if (ruleType === 'interval' && (v < 1 || v > 3650)) return 'Intervalo deve ser entre 1 e 3650 dias.';
  if (ruleType === 'weekly' && (v < 0 || v > 6)) return 'Dia da semana inválido.';
  if (ruleType === 'monthly' && (v < 1 || v > 31)) return 'Dia do mês deve ser entre 1 e 31.';
  return null;
}

/** Dia `day` do mês informado; se o mês for mais curto (ex.: dia 31 em abril), usa o último dia. */
function monthlyDate(year, month1to12, day) {
  const d = Math.min(day, daysInMonth(year, month1to12));
  return `${year}-${String(month1to12).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * Primeira ocorrência da regra em `from` ou depois (inclusive).
 * Para "a cada X dias" a primeira ocorrência é o próprio `from`.
 */
export function firstOnOrAfter(ruleType, ruleValue, from) {
  const v = Number(ruleValue);
  if (ruleType === 'interval') return from;
  if (ruleType === 'weekly') {
    const delta = (v - weekday(from) + 7) % 7;
    return addDays(from, delta);
  }
  // monthly
  const [y, m] = from.split('-').map(Number);
  const candidate = monthlyDate(y, m, v);
  if (candidate >= from) return candidate;
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  return monthlyDate(ny, nm, v);
}

/**
 * Próximo vencimento depois de concluir um lembrete.
 * - interval: X dias depois da data em que foi concluído.
 * - weekly/monthly: próxima ocorrência estritamente depois do vencimento atual
 *   ou de hoje (o que for maior). Assim, concluir com atraso não deixa o lembrete
 *   vencido de novo, e concluir adiantado não faz ele vencer outra vez no mesmo ciclo.
 */
export function nextDueAfterCompletion(ruleType, ruleValue, currentDue, doneDate) {
  if (ruleType === 'interval') return addDays(doneDate, Number(ruleValue));
  const base = maxDate(currentDue, doneDate);
  return firstOnOrAfter(ruleType, ruleValue, addDays(base, 1));
}

/** Status para exibição. */
export function reminderStatus(nextDue, todayStr) {
  const days = diffDays(todayStr, nextDue);
  if (days < 0) return { status: 'overdue', days };
  if (days === 0) return { status: 'today', days: 0 };
  return { status: 'upcoming', days };
}
