import { Router } from 'express';
import { db } from '../db.js';
import { addDays, isValidDate, today } from '../dates.js';
import { HttpError, cleanText, parseId, wrap } from './util.js';

// Pendentes primeiro, depois prioridade (1 = Alta), depois ordem de criação.
const ORDER = 'ORDER BY done ASC, priority ASC, id ASC';

const stmt = {
  byDate: db.prepare(`SELECT * FROM tasks WHERE date = ? ${ORDER}`),
  overdue: db.prepare(`SELECT * FROM tasks WHERE date < ? AND done = 0 ORDER BY date ASC, priority ASC, id ASC`),
  upcoming: db.prepare(`SELECT * FROM tasks WHERE date > ? AND done = 0 ORDER BY date ASC, priority ASC, id ASC LIMIT 50`),
  get: db.prepare('SELECT * FROM tasks WHERE id = ?'),
  insert: db.prepare('INSERT INTO tasks (title, date, priority) VALUES (?, ?, ?)'),
  remove: db.prepare('DELETE FROM tasks WHERE id = ?'),
  moveOverdue: db.prepare('UPDATE tasks SET date = ? WHERE date < ? AND done = 0'),
  discardOverdue: db.prepare('DELETE FROM tasks WHERE date < ? AND done = 0'),
};

function format(t) {
  return { ...t, done: !!t.done };
}

export function tasksForDate(date) {
  return stmt.byDate.all(date).map(format);
}

export function overdueTasks(todayStr = today()) {
  return stmt.overdue.all(todayStr).map(format);
}

function parsePriority(value) {
  if (value === undefined || value === null) return 2;
  const p = Number(value);
  if (![1, 2, 3].includes(p)) throw new HttpError(400, 'Prioridade inválida (1 = Alta, 2 = Média, 3 = Baixa).');
  return p;
}

function parseDate(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  if (!isValidDate(value)) throw new HttpError(400, 'Data inválida.');
  return value;
}

function getOr404(id) {
  const t = stmt.get.get(id);
  if (!t) throw new HttpError(404, 'Tarefa não encontrada.');
  return t;
}

const router = Router();

router.get('/', wrap((req, res) => {
  res.json(tasksForDate(parseDate(req.query.date, today())));
}));

router.get('/overdue', wrap((req, res) => {
  res.json(overdueTasks());
}));

router.get('/upcoming', wrap((req, res) => {
  res.json(stmt.upcoming.all(today()).map(format));
}));

router.post('/', wrap((req, res) => {
  const title = cleanText(req.body.title, { field: 'Título', max: 200 });
  const date = parseDate(req.body.date, today());
  const priority = parsePriority(req.body.priority);
  const info = stmt.insert.run(title, date, priority);
  res.status(201).json(format(stmt.get.get(info.lastInsertRowid)));
}));

router.patch('/:id', wrap((req, res) => {
  const id = parseId(req.params.id);
  const t = getOr404(id);
  const title = req.body.title !== undefined ? cleanText(req.body.title, { field: 'Título', max: 200 }) : t.title;
  const date = req.body.date !== undefined ? parseDate(req.body.date, t.date) : t.date;
  const priority = req.body.priority !== undefined ? parsePriority(req.body.priority) : t.priority;
  let done = t.done;
  let doneAt = t.done_at;
  if (req.body.done !== undefined) {
    done = req.body.done ? 1 : 0;
    doneAt = done ? (t.done_at || new Date().toISOString()) : null;
  }
  db.prepare('UPDATE tasks SET title = ?, date = ?, priority = ?, done = ?, done_at = ? WHERE id = ?')
    .run(title, date, priority, done, doneAt, id);
  res.json(format(stmt.get.get(id)));
}));

/** "Jogar para amanhã": move para o dia seguinte a hoje. */
router.post('/:id/postpone', wrap((req, res) => {
  const id = parseId(req.params.id);
  const t = getOr404(id);
  if (t.done) throw new HttpError(400, 'A tarefa já foi concluída.');
  db.prepare('UPDATE tasks SET date = ? WHERE id = ?').run(addDays(today(), 1), id);
  res.json(format(stmt.get.get(id)));
}));

router.delete('/:id', wrap((req, res) => {
  const id = parseId(req.params.id);
  getOr404(id);
  stmt.remove.run(id);
  res.json({ ok: true });
}));

router.post('/overdue/move-today', wrap((req, res) => {
  const t = today();
  const info = stmt.moveOverdue.run(t, t);
  res.json({ moved: info.changes });
}));

router.post('/overdue/discard', wrap((req, res) => {
  const info = stmt.discardOverdue.run(today());
  res.json({ discarded: info.changes });
}));

export default router;
