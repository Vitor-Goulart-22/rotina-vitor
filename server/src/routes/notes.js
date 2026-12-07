import { Router } from 'express';
import { db } from '../db.js';
import { isValidDate } from '../dates.js';
import { HttpError, cleanText, parseId, wrap } from './util.js';

// ---------- Notas rápidas ----------
export const notesRouter = Router();

notesRouter.get('/', wrap((req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    return res.json(db.prepare("SELECT * FROM notes WHERE content LIKE ? ESCAPE '\\' ORDER BY updated_at DESC, id DESC LIMIT 200").all(like));
  }
  return res.json(db.prepare('SELECT * FROM notes ORDER BY updated_at DESC, id DESC LIMIT 200').all());
}));

notesRouter.post('/', wrap((req, res) => {
  const content = cleanText(req.body.content, { field: 'Conteúdo', max: 5000 });
  const info = db.prepare('INSERT INTO notes (content) VALUES (?)').run(content);
  res.status(201).json(db.prepare('SELECT * FROM notes WHERE id = ?').get(info.lastInsertRowid));
}));

notesRouter.patch('/:id', wrap((req, res) => {
  const id = parseId(req.params.id);
  const content = cleanText(req.body.content, { field: 'Conteúdo', max: 5000 });
  const info = db.prepare("UPDATE notes SET content = ?, updated_at = datetime('now') WHERE id = ?").run(content, id);
  if (!info.changes) throw new HttpError(404, 'Nota não encontrada.');
  res.json(db.prepare('SELECT * FROM notes WHERE id = ?').get(id));
}));

notesRouter.delete('/:id', wrap((req, res) => {
  const id = parseId(req.params.id);
  const info = db.prepare('DELETE FROM notes WHERE id = ?').run(id);
  if (!info.changes) throw new HttpError(404, 'Nota não encontrada.');
  res.json({ ok: true });
}));

// ---------- Diário (resumo do dia) ----------
export const journalRouter = Router();

export function getJournal(date) {
  return db.prepare('SELECT * FROM journal WHERE date = ?').get(date) || { date, content: '', updated_at: null };
}

journalRouter.get('/', wrap((req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 60, 1), 365);
  const rows = db.prepare(
    "SELECT date, substr(content, 1, 140) AS preview, updated_at FROM journal WHERE content <> '' ORDER BY date DESC LIMIT ?",
  ).all(limit);
  res.json(rows);
}));

journalRouter.get('/:date', wrap((req, res) => {
  if (!isValidDate(req.params.date)) throw new HttpError(400, 'Data inválida.');
  res.json(getJournal(req.params.date));
}));

journalRouter.put('/:date', wrap((req, res) => {
  const { date } = req.params;
  if (!isValidDate(date)) throw new HttpError(400, 'Data inválida.');
  const content = cleanText(req.body.content ?? '', { field: 'Resumo', max: 20000, required: false });
  if (!content) {
    db.prepare('DELETE FROM journal WHERE date = ?').run(date);
  } else {
    db.prepare(`
      INSERT INTO journal (date, content, updated_at) VALUES (?, ?, datetime('now'))
      ON CONFLICT(date) DO UPDATE SET content = excluded.content, updated_at = excluded.updated_at
    `).run(date, content);
  }
  res.json(getJournal(date));
}));
