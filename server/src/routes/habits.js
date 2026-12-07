import { Router } from 'express';
import { db } from '../db.js';
import { addDays, isValidDate, today } from '../dates.js';
import { bestStreak, currentStreak } from '../streak.js';
import { HttpError, cleanText, parseId, wrap } from './util.js';

const COLOR_RE = /^#[0-9a-fA-F]{6}$/;

const stmt = {
  list: db.prepare('SELECT * FROM habits WHERE archived = ? ORDER BY position, id'),
  get: db.prepare('SELECT * FROM habits WHERE id = ?'),
  logs: db.prepare('SELECT date FROM habit_logs WHERE habit_id = ? ORDER BY date'),
  insert: db.prepare('INSERT INTO habits (name, icon, color, position) VALUES (?, ?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM habits))'),
  updateStreak: db.prepare('UPDATE habits SET streak_atual = ?, melhor_streak = ? WHERE id = ?'),
  hasLog: db.prepare('SELECT 1 FROM habit_logs WHERE habit_id = ? AND date = ?'),
  addLog: db.prepare('INSERT OR IGNORE INTO habit_logs (habit_id, date) VALUES (?, ?)'),
  delLog: db.prepare('DELETE FROM habit_logs WHERE habit_id = ? AND date = ?'),
  remove: db.prepare('DELETE FROM habits WHERE id = ?'),
};

/**
 * Calcula streak atual, recorde e últimos 7 dias. Persiste streak_atual/melhor_streak
 * quando mudam (inclusive o reset para 0 quando o dia vira sem o hábito ter sido feito).
 */
export function enrichHabit(habit, todayStr = today()) {
  const dates = stmt.logs.all(habit.id).map((r) => r.date);
  const set = new Set(dates);
  const streak = currentStreak(set, todayStr);
  const best = bestStreak(dates);
  if (streak !== habit.streak_atual || best !== habit.melhor_streak) {
    stmt.updateStreak.run(streak, best, habit.id);
  }
  const last7 = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = addDays(todayStr, -i);
    last7.push({ date: d, done: set.has(d) });
  }
  return {
    id: habit.id,
    name: habit.name,
    icon: habit.icon,
    color: habit.color,
    archived: !!habit.archived,
    position: habit.position,
    done_today: set.has(todayStr),
    streak_atual: streak,
    melhor_streak: best,
    total: dates.length,
    last7,
  };
}

export function listHabits(archived = false, todayStr = today()) {
  return stmt.list.all(archived ? 1 : 0).map((h) => enrichHabit(h, todayStr));
}

function getHabitOr404(id) {
  const h = stmt.get.get(id);
  if (!h) throw new HttpError(404, 'Hábito não encontrado.');
  return h;
}

function parseColor(value) {
  if (value === undefined || value === null || value === '') return '#22c55e';
  if (typeof value !== 'string' || !COLOR_RE.test(value)) throw new HttpError(400, 'Cor inválida.');
  return value.toLowerCase();
}

const router = Router();

router.get('/', wrap((req, res) => {
  res.json(listHabits(req.query.archived === '1'));
}));

router.post('/', wrap((req, res) => {
  const name = cleanText(req.body.name, { field: 'Nome', max: 80 });
  const icon = cleanText(req.body.icon, { field: 'Ícone', max: 8, required: false });
  const color = parseColor(req.body.color);
  const info = stmt.insert.run(name, icon, color);
  res.status(201).json(enrichHabit(stmt.get.get(info.lastInsertRowid)));
}));

router.patch('/:id', wrap((req, res) => {
  const id = parseId(req.params.id);
  const h = getHabitOr404(id);
  const name = req.body.name !== undefined ? cleanText(req.body.name, { field: 'Nome', max: 80 }) : h.name;
  const icon = req.body.icon !== undefined ? cleanText(req.body.icon, { field: 'Ícone', max: 8, required: false }) : h.icon;
  const color = req.body.color !== undefined ? parseColor(req.body.color) : h.color;
  const archived = req.body.archived !== undefined ? (req.body.archived ? 1 : 0) : h.archived;
  db.prepare('UPDATE habits SET name = ?, icon = ?, color = ?, archived = ? WHERE id = ?').run(name, icon, color, archived, id);
  res.json(enrichHabit(stmt.get.get(id)));
}));

router.delete('/:id', wrap((req, res) => {
  const id = parseId(req.params.id);
  getHabitOr404(id);
  stmt.remove.run(id);
  res.json({ ok: true });
}));

/** Marca/desmarca o hábito em uma data (padrão: hoje). Não permite datas futuras. */
router.post('/:id/toggle', wrap((req, res) => {
  const id = parseId(req.params.id);
  getHabitOr404(id);
  const todayStr = today();
  const date = req.body?.date ?? todayStr;
  if (!isValidDate(date)) throw new HttpError(400, 'Data inválida.');
  if (date > todayStr) throw new HttpError(400, 'Não é possível marcar datas futuras.');

  let done;
  if (typeof req.body?.done === 'boolean') done = req.body.done;
  else done = !stmt.hasLog.get(id, date);

  if (done) stmt.addLog.run(id, date);
  else stmt.delLog.run(id, date);

  res.json(enrichHabit(stmt.get.get(id), todayStr));
}));

router.post('/reorder', wrap((req, res) => {
  const ids = req.body?.ids;
  if (!Array.isArray(ids)) throw new HttpError(400, 'Lista de IDs inválida.');
  const update = db.prepare('UPDATE habits SET position = ? WHERE id = ?');
  db.transaction(() => ids.forEach((id, i) => update.run(i + 1, parseId(id))))();
  res.json({ ok: true });
}));

export default router;
