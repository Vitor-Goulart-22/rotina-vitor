import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, diffDays, isValidDate, today, weekday } from '../src/dates.js';
import { bestStreak, currentStreak } from '../src/streak.js';
import { firstOnOrAfter, nextDueAfterCompletion, reminderStatus, validateRule } from '../src/recurrence.js';

test('today() usa America/Campo_Grande e não UTC', () => {
  // 02:30 UTC de 08/12 = 22:30 de 07/12 em Campo Grande (UTC-4)
  assert.equal(today(new Date('2026-12-08T02:30:00Z')), '2026-12-07');
  // 04:00 UTC = meia-noite em Campo Grande
  assert.equal(today(new Date('2026-12-08T04:00:00Z')), '2026-12-08');
});

test('aritmética de datas', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-03-01', -1), '2028-02-29');
  assert.equal(diffDays('2026-12-07', '2026-12-10'), 3);
  assert.equal(weekday('2026-12-07'), 1); // segunda-feira
  assert.ok(isValidDate('2026-02-28'));
  assert.ok(!isValidDate('2026-02-30'));
  assert.ok(!isValidDate('07/12/2026'));
});

test('streak atual', () => {
  const t = '2026-12-07';
  assert.equal(currentStreak([], t), 0);
  assert.equal(currentStreak(['2026-12-07'], t), 1);
  assert.equal(currentStreak(['2026-12-05', '2026-12-06', '2026-12-07'], t), 3);
  // não fez hoje, mas fez ontem: a sequência continua viva
  assert.equal(currentStreak(['2026-12-05', '2026-12-06'], t), 2);
  // não fez ontem nem hoje: zera
  assert.equal(currentStreak(['2026-12-04', '2026-12-05'], t), 0);
});

test('melhor streak', () => {
  assert.equal(bestStreak([]), 0);
  assert.equal(bestStreak(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05', '2026-12-06']), 3);
  assert.equal(bestStreak(['2026-12-31', '2027-01-01']), 2);
});

test('validação de regras', () => {
  assert.equal(validateRule('interval', 15), null);
  assert.ok(validateRule('interval', 0));
  assert.ok(validateRule('weekly', 7));
  assert.ok(validateRule('monthly', 32));
  assert.ok(validateRule('yearly', 1));
});

test('primeira ocorrência', () => {
  // 2026-12-07 é segunda (1)
  assert.equal(firstOnOrAfter('weekly', 1, '2026-12-07'), '2026-12-07');
  assert.equal(firstOnOrAfter('weekly', 3, '2026-12-07'), '2026-12-09');
  assert.equal(firstOnOrAfter('weekly', 0, '2026-12-07'), '2026-12-13');
  assert.equal(firstOnOrAfter('monthly', 10, '2026-12-07'), '2026-12-10');
  assert.equal(firstOnOrAfter('monthly', 5, '2026-12-07'), '2027-01-05');
  assert.equal(firstOnOrAfter('monthly', 31, '2027-02-01'), '2027-02-28');
  assert.equal(firstOnOrAfter('interval', 15, '2026-12-07'), '2026-12-07');
});

test('próximo vencimento ao concluir', () => {
  // a cada 15 dias: conta a partir da conclusão
  assert.equal(nextDueAfterCompletion('interval', 15, '2026-12-01', '2026-12-07'), '2026-12-22');
  // semanal concluído no dia
  assert.equal(nextDueAfterCompletion('weekly', 1, '2026-12-07', '2026-12-07'), '2026-12-14');
  // semanal concluído com atraso (venceu seg 30/11, concluído qua 02/12): próxima seg 07/12
  assert.equal(nextDueAfterCompletion('weekly', 1, '2026-11-30', '2026-12-02'), '2026-12-07');
  // semanal concluído adiantado (vence seg 07/12, concluído sáb 05/12): pula para 14/12
  assert.equal(nextDueAfterCompletion('weekly', 1, '2026-12-07', '2026-12-05'), '2026-12-14');
  // mensal dia 10
  assert.equal(nextDueAfterCompletion('monthly', 10, '2026-12-10', '2026-12-10'), '2027-01-10');
  // mensal dia 31 em fevereiro
  assert.equal(nextDueAfterCompletion('monthly', 31, '2027-01-31', '2027-01-31'), '2027-02-28');
  assert.equal(nextDueAfterCompletion('monthly', 31, '2027-02-28', '2027-02-28'), '2027-03-31');
});

test('status do lembrete', () => {
  assert.deepEqual(reminderStatus('2026-12-05', '2026-12-07'), { status: 'overdue', days: -2 });
  assert.deepEqual(reminderStatus('2026-12-07', '2026-12-07'), { status: 'today', days: 0 });
  assert.deepEqual(reminderStatus('2026-12-10', '2026-12-07'), { status: 'upcoming', days: 3 });
});
