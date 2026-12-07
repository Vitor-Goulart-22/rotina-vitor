import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertAuthConfig, loginHandler, logoutHandler, requireAuth, sessionHandler } from './auth.js';
import { DB_PATH, db } from './db.js';
import { APP_TZ, today } from './dates.js';
import habitsRouter, { listHabits } from './routes/habits.js';
import tasksRouter, { overdueTasks, tasksForDate } from './routes/tasks.js';
import remindersRouter, { dueReminders } from './routes/reminders.js';
import { getJournal, journalRouter, notesRouter } from './routes/notes.js';
import { wrap } from './routes/util.js';

assertAuthConfig();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = process.env.PUBLIC_DIR || path.resolve(__dirname, '../public');
const PORT = Number(process.env.PORT || 3005);

const app = express();

// O app fica atrás de um proxy reverso externo (HTTPS termina lá).
// Confiar no proxy faz req.secure/req.ip respeitarem X-Forwarded-Proto/X-Forwarded-For.
// TRUST_PROXY aceita: número de saltos (padrão 1), "true", ou lista de IPs/sub-redes.
const trustProxyEnv = process.env.TRUST_PROXY ?? '1';
const trustProxy = /^\d+$/.test(trustProxyEnv) ? Number(trustProxyEnv)
  : trustProxyEnv === 'true' ? true
    : trustProxyEnv === 'false' ? false
      : trustProxyEnv;
app.set('trust proxy', trustProxy);
app.disable('x-powered-by');

app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
  });
  next();
});

app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, today: today(), tz: APP_TZ });
});

app.post('/api/auth/login', loginHandler);
app.post('/api/auth/logout', logoutHandler);
app.get('/api/auth/session', sessionHandler);

app.use('/api', requireAuth);

app.get('/api/today', wrap((req, res) => {
  const t = today();
  const habits = listHabits(false, t);
  const tasks = tasksForDate(t);
  res.json({
    date: t,
    tz: APP_TZ,
    habits,
    habits_done: habits.filter((h) => h.done_today).length,
    tasks,
    tasks_pending: tasks.filter((x) => !x.done).length,
    overdue_tasks: overdueTasks(t),
    reminders: dueReminders(t),
    journal: getJournal(t),
  });
}));

app.use('/api/habits', habitsRouter);
app.use('/api/tasks', tasksRouter);
app.use('/api/reminders', remindersRouter);
app.use('/api/notes', notesRouter);
app.use('/api/journal', journalRouter);

app.use('/api', (req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));

// ---------- Frontend estático (SPA) ----------
if (fs.existsSync(PUBLIC_DIR)) {
  app.use('/assets', express.static(path.join(PUBLIC_DIR, 'assets'), { immutable: true, maxAge: '1y' }));
  app.use(express.static(PUBLIC_DIR, {
    index: false,
    setHeaders(res, filePath) {
      // sw.js e manifest não podem ficar presos em cache, senão atualizações não chegam.
      if (filePath.endsWith('sw.js') || filePath.endsWith('.webmanifest')) res.set('Cache-Control', 'no-cache');
    },
  }));
  app.get('*', (req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
  });
}

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido.' });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  return res.status(status).json({ error: status >= 500 ? 'Erro interno.' : err.message });
});

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`Rotina Vitor ouvindo na porta ${PORT} | TZ=${APP_TZ} | hoje=${today()} | db=${DB_PATH}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
