import { Router } from 'express';
import { db } from '../db.js';
import { isValidDate, today } from '../dates.js';
import { firstOnOrAfter, nextDueAfterCompletion, reminderStatus, validateRule } from '../recurrence.js';
import { HttpError, cleanText, parseId, wrap } from './util.js';

const stmt = {
  list: db.prepare('SELECT * FROM reminders WHERE archived = ? ORDER BY next_due ASC, id ASC'),
  due: db.prepare('SELECT * FROM reminders WHERE archived = 0 AND next_due <= ? ORDER BY next_due ASC, id ASC'),
  get: db.prepare('SELECT * FROM reminders WHERE id = ?'),
  lastDone: db.prepare('SELECT done_date FROM reminder_logs WHERE reminder_id = ? ORDER BY done_date DESC, id DESC LIMIT 1'),
  history: db.prepare('SELECT * FROM reminder_logs WHERE reminder_id = ? ORDER BY done_date DESC, id DESC LIMIT 100'),
};

export function formatReminder(r, todayStr = today()) {
  const last = stmt.lastDone.get(r.id);
  return {
    ...r,
    archived: !!r.archived,
    last_done: last ? last.done_date : null,
    ...reminderStatus(r.next_due, todayStr),
  };
}

export function dueReminders(todayStr = today()) {
  return stmt.due.all(todayStr).map((r) => formatReminder(r, todayStr));
}

function getOr404(id) {
  const r = stmt.get.get(id);
  if (!r) throw new HttpError(404, 'Lembrete não encontrado.');
  return r;
}

function parseRule(body, fallback = {}) {
  const ruleType = body.rule_type ?? fallback.rule_type;
  const ruleValue = body.rule_value ?? fallback.rule_value;
  const error = validateRule(ruleType, ruleValue);
  if (error) throw new HttpError(400, error);
  return { ruleType, ruleValue: Number(ruleValue) };
}

const router = Router();

router.get('/', wrap((req, res) => {
  const t = today();
  res.json(stmt.list.all(req.query.archived === '1' ? 1 : 0).map((r) => formatReminder(r, t)));
}));

router.post('/', wrap((req, res) => {
  const title = cleanText(req.body.title, { field: 'Título', max: 120 });
  const notes = cleanText(req.body.notes, { field: 'Observações', max: 1000, required: false });
  const { ruleType, ruleValue } = parseRule(req.body);
  let nextDue = req.body.next_due;
  if (nextDue) {
    if (!isValidDate(nextDue)) throw new HttpError(400, 'Data do próximo vencimento inválida.');
  } else {
    nextDue = firstOnOrAfter(ruleType, ruleValue, today());
  }
  const info = db.prepare('INSERT INTO reminders (title, notes, rule_type, rule_value, next_due) VALUES (?, ?, ?, ?, ?)')
    .run(title, notes, ruleType, ruleValue, nextDue);
  res.status(201).json(formatReminder(stmt.get.get(info.lastInsertRowid)));
}));

router.patch('/:id', wrap((req, res) => {
  const id = parseId(req.params.id);
  const r = getOr404(id);
  const title = req.body.title !== undefined ? cleanText(req.body.title, { field: 'Título', max: 120 }) : r.title;
  const notes = req.body.notes !== undefined ? cleanText(req.body.notes, { field: 'Observações', max: 1000, required: false }) : r.notes;
  const { ruleType, ruleValue } = parseRule(req.body, r);
  const archived = req.body.archived !== undefined ? (req.body.archived ? 1 : 0) : r.archived;

  let nextDue = r.next_due;
  if (req.body.next_due) {
    if (!isValidDate(req.body.next_due)) throw new HttpError(400, 'Data do próximo vencimento inválida.');
    nextDue = req.body.next_due;
  } else if (ruleType !== r.rule_type || ruleValue !== r.rule_value) {
    // Regra mudou e nenhuma data foi informada: recalcula a partir de hoje.
    nextDue = firstOnOrAfter(ruleType, ruleValue, today());
  }

  db.prepare('UPDATE reminders SET title = ?, notes = ?, rule_type = ?, rule_value = ?, next_due = ?, archived = ? WHERE id = ?')
    .run(title, notes, ruleType, ruleValue, nextDue, archived, id);
  res.json(formatReminder(stmt.get.get(id)));
}));

router.delete('/:id', wrap((req, res) => {
  const id = parseId(req.params.id);
  getOr404(id);
  db.prepare('DELETE FROM reminders WHERE id = ?').run(id);
  res.json({ ok: true });
}));

/** Conclui: registra no histórico e recalcula o próximo vencimento. */
router.post('/:id/complete', wrap((req, res) => {
  const id = parseId(req.params.id);
  const r = getOr404(id);
  const t = today();
  const next = nextDueAfterCompletion(r.rule_type, r.rule_value, r.next_due, t);
  db.transaction(() => {
    db.prepare('INSERT INTO reminder_logs (reminder_id, due_date, done_date) VALUES (?, ?, ?)').run(id, r.next_due, t);
    db.prepare('UPDATE reminders SET next_due = ? WHERE id = ?').run(next, id);
  })();
  res.json(formatReminder(stmt.get.get(id), t));
}));

/** Desfaz a última conclusão (volta o vencimento anterior). */
router.post('/:id/undo', wrap((req, res) => {
  const id = parseId(req.params.id);
  getOr404(id);
  const last = db.prepare('SELECT * FROM reminder_logs WHERE reminder_id = ? ORDER BY id DESC LIMIT 1').get(id);
  if (!last) throw new HttpError(400, 'Nada para desfazer.');
  db.transaction(() => {
    db.prepare('DELETE FROM reminder_logs WHERE id = ?').run(last.id);
    db.prepare('UPDATE reminders SET next_due = ? WHERE id = ?').run(last.due_date, id);
  })();
  res.json(formatReminder(stmt.get.get(id)));
}));

router.get('/:id/history', wrap((req, res) => {
  const id = parseId(req.params.id);
  getOr404(id);
  res.json(stmt.history.all(id));
}));

export default router;
