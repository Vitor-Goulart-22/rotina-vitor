import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { formatLong } from '../dates.js';
import { Button, Card, Empty, Icon, SectionTitle, Spinner, inputClass, useToast } from '../components/ui.jsx';
import { HabitRow } from '../components/habits.jsx';
import { TaskComposer, TaskItem, sortTasks } from '../components/tasks.jsx';
import { ReminderItem } from '../components/reminders.jsx';
import { JournalEditor } from '../components/journal.jsx';
import TaskEditSheet from '../components/TaskEditSheet.jsx';

export default function Today({ go }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [editing, setEditing] = useState(null);
  const [upcoming, setUpcoming] = useState(null);
  const [showUpcoming, setShowUpcoming] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await api.get('/api/today'));
    } catch (err) {
      toast(err.message, { type: 'error' });
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const loadUpcoming = useCallback(async () => {
    setUpcoming(await api.get('/api/tasks/upcoming'));
  }, []);

  useEffect(() => { if (showUpcoming) loadUpcoming(); }, [showUpcoming, loadUpcoming]);

  if (!data) return <Spinner />;
  const today = data.date;

  // ---------- Hábitos ----------
  async function toggleHabit(habit, done, date = today) {
    // Atualização otimista: a tela responde na hora.
    setData((d) => ({
      ...d,
      habits: d.habits.map((h) => (h.id === habit.id ? {
        ...h,
        done_today: date === today ? done : h.done_today,
        last7: h.last7.map((x) => (x.date === date ? { ...x, done } : x)),
      } : h)),
    }));
    try {
      const updated = await api.post(`/api/habits/${habit.id}/toggle`, { date, done });
      setData((d) => {
        const habits = d.habits.map((h) => (h.id === updated.id ? updated : h));
        return { ...d, habits, habits_done: habits.filter((h) => h.done_today).length };
      });
    } catch (err) {
      toast(err.message, { type: 'error' });
      load();
    }
  }

  // ---------- Tarefas ----------
  function patchTaskLocal(id, changes) {
    setData((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? { ...t, ...changes } : t)) }));
  }

  async function createTask(body) {
    try {
      const t = await api.post('/api/tasks', body);
      if (t.date === today) setData((d) => ({ ...d, tasks: [...d.tasks, t] }));
      else {
        toast('Tarefa agendada.');
        if (showUpcoming) loadUpcoming();
      }
    } catch (err) {
      toast(err.message, { type: 'error' });
    }
  }

  async function toggleTask(task, done) {
    patchTaskLocal(task.id, { done });
    try {
      await api.patch(`/api/tasks/${task.id}`, { done });
    } catch (err) {
      toast(err.message, { type: 'error' });
      load();
    }
  }

  async function postpone(task) {
    const before = data;
    setData((d) => ({
      ...d,
      tasks: d.tasks.filter((t) => t.id !== task.id),
      overdue_tasks: d.overdue_tasks.filter((t) => t.id !== task.id),
    }));
    try {
      await api.post(`/api/tasks/${task.id}/postpone`);
      if (showUpcoming) loadUpcoming();
      toast('Jogada para amanhã.', {
        action: {
          label: 'Desfazer',
          onClick: async () => {
            await api.patch(`/api/tasks/${task.id}`, { date: task.date });
            load();
            if (showUpcoming) loadUpcoming();
          },
        },
      });
    } catch (err) {
      setData(before);
      toast(err.message, { type: 'error' });
    }
  }

  async function saveTask(task, changes) {
    try {
      await api.patch(`/api/tasks/${task.id}`, changes);
      load();
      if (showUpcoming) loadUpcoming();
    } catch (err) {
      toast(err.message, { type: 'error' });
    }
  }

  async function deleteTask(task) {
    try {
      await api.del(`/api/tasks/${task.id}`);
      setData((d) => ({ ...d, tasks: d.tasks.filter((t) => t.id !== task.id) }));
      if (showUpcoming) loadUpcoming();
    } catch (err) {
      toast(err.message, { type: 'error' });
    }
  }

  async function moveOverdue() {
    const { moved } = await api.post('/api/tasks/overdue/move-today');
    toast(`${moved} ${moved === 1 ? 'tarefa movida' : 'tarefas movidas'} para hoje.`);
    load();
  }

  async function discardOverdue() {
    if (!window.confirm('Descartar (excluir) todas as tarefas pendentes de dias anteriores?')) return;
    const { discarded } = await api.post('/api/tasks/overdue/discard');
    toast(`${discarded} ${discarded === 1 ? 'tarefa descartada' : 'tarefas descartadas'}.`);
    load();
  }

  // ---------- Lembretes ----------
  async function completeReminder(r) {
    setData((d) => ({ ...d, reminders: d.reminders.filter((x) => x.id !== r.id) }));
    try {
      await api.post(`/api/reminders/${r.id}/complete`);
      toast('Lembrete concluído.', {
        action: { label: 'Desfazer', onClick: async () => { await api.post(`/api/reminders/${r.id}/undo`); load(); } },
      });
    } catch (err) {
      toast(err.message, { type: 'error' });
      load();
    }
  }

  const tasks = sortTasks(data.tasks);
  const habitsDone = data.habits.filter((h) => h.done_today).length;
  const habitsTotal = data.habits.length;
  const tasksDone = tasks.filter((t) => t.done).length;
  const tasksPending = tasks.length - tasksDone;
  const pct = habitsTotal ? Math.round((habitsDone / habitsTotal) * 100) : 0;
  const overdue = data.overdue_tasks;

  return (
    <div className="space-y-6 pt-6 md:pt-10">
      {/* Cabeçalho / resumo */}
      <header>
        <p className="text-sm text-neutral-500">Hoje</p>
        <h1 className="text-2xl font-semibold tracking-tight">{formatLong(today)}</h1>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <Stat label="Hábitos" value={`${habitsDone}/${habitsTotal}`}>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-neutral-800">
              <div className="h-full rounded-full bg-emerald-500 transition-all duration-500" style={{ width: `${pct}%` }} />
            </div>
          </Stat>
          <Stat label="Tarefas pendentes" value={tasksPending} />
          <Stat label="Lembretes" value={data.reminders.length} tone={data.reminders.some((r) => r.status === 'overdue') ? 'text-red-300' : undefined} />
        </div>
      </header>

      {/* Aviso de tarefas atrasadas */}
      {overdue.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-sm animate-fade-up">
          <span className="flex-1 min-w-[180px] text-amber-200/90">
            {overdue.length} {overdue.length === 1 ? 'tarefa pendente' : 'tarefas pendentes'} de dias anteriores
          </span>
          <Button className="px-3 py-1.5 text-xs" onClick={moveOverdue}>Mover todas para hoje</Button>
          <Button variant="ghost" className="px-3 py-1.5 text-xs" onClick={discardOverdue}>Descartar</Button>
        </div>
      )}

      {/* Hábitos */}
      <div>
        <SectionTitle right={<button type="button" className="text-xs text-neutral-500 hover:text-neutral-300" onClick={() => go('habitos')}>Gerenciar</button>}>
          Hábitos
        </SectionTitle>
        <Card className="divide-y divide-neutral-800/70">
          {data.habits.length === 0 ? (
            <Empty>
              Nenhum hábito ainda.{' '}
              <button type="button" className="text-emerald-400" onClick={() => go('habitos')}>Criar o primeiro</button>
            </Empty>
          ) : data.habits.map((h) => (
            <HabitRow key={h.id} habit={h} compact onToggle={(habit, v) => toggleHabit(habit, v)} />
          ))}
        </Card>
      </div>

      {/* Tarefas */}
      <div>
        <SectionTitle right={tasks.length > 0 && <span className="text-xs text-neutral-600">{tasksDone}/{tasks.length}</span>}>
          Tarefas de hoje
        </SectionTitle>
        <Card>
          <TaskComposer today={today} onCreate={createTask} />
          <div className="divide-y divide-neutral-800/70 border-t border-neutral-800/70">
            {tasks.length === 0 ? <Empty>Nada para hoje. Aproveite! ✨</Empty> : tasks.map((t) => (
              <TaskItem key={t.id} task={t} today={today} onToggle={toggleTask} onPostpone={postpone} onEdit={setEditing} />
            ))}
          </div>
        </Card>
        <button type="button" onClick={() => setShowUpcoming((v) => !v)}
          className="mt-2 flex items-center gap-1 px-1 text-xs text-neutral-500 hover:text-neutral-300">
          <Icon name={showUpcoming ? 'chevronLeft' : 'chevronRight'} className={`w-3.5 h-3.5 transition ${showUpcoming ? '-rotate-90' : ''}`} />
          Próximos dias
        </button>
        {showUpcoming && (
          <Card className="mt-2 divide-y divide-neutral-800/70">
            {upcoming === null ? <Spinner /> : upcoming.length === 0 ? <Empty>Nenhuma tarefa agendada.</Empty> : upcoming.map((t) => (
              <TaskItem key={t.id} task={t} today={today} showDate onToggle={async (task, v) => { await toggleTask(task, v); loadUpcoming(); }} onEdit={setEditing} />
            ))}
          </Card>
        )}
      </div>

      {/* Lembretes que vencem hoje ou atrasados */}
      {data.reminders.length > 0 && (
        <div>
          <SectionTitle right={<button type="button" className="text-xs text-neutral-500 hover:text-neutral-300" onClick={() => go('lembretes')}>Ver todos</button>}>
            Lembretes
          </SectionTitle>
          <Card className="divide-y divide-neutral-800/70">
            {data.reminders.map((r) => <ReminderItem key={r.id} r={r} onComplete={completeReminder} onEdit={() => go('lembretes')} />)}
          </Card>
        </div>
      )}

      {/* Resumo do dia + nota rápida */}
      <div>
        <SectionTitle right={<button type="button" className="text-xs text-neutral-500 hover:text-neutral-300" onClick={() => go('notas')}>Diário</button>}>
          Resumo do dia
        </SectionTitle>
        <Card className="p-3">
          <JournalEditor key={today} date={today} initial={data.journal.content} rows={3} />
          <QuickNote />
        </Card>
      </div>

      <TaskEditSheet task={editing} onClose={() => setEditing(null)} onSave={saveTask} onDelete={deleteTask} />
    </div>
  );
}

function Stat({ label, value, tone, children }) {
  return (
    <Card className="px-3 py-3">
      <div className={`text-xl font-semibold tabular-nums ${tone || ''}`}>{value}</div>
      <div className="text-[11px] leading-tight text-neutral-500">{label}</div>
      {children}
    </Card>
  );
}

function QuickNote() {
  const toast = useToast();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    try {
      await api.post('/api/notes', { content: text.trim() });
      setText('');
      toast('Nota rápida salva.');
    } catch (err) {
      toast(err.message, { type: 'error' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-1 flex gap-2">
      <input className={inputClass} placeholder="Nota rápida: uma ideia, um link…" value={text}
        onChange={(e) => setText(e.target.value)} maxLength={5000} />
      <Button type="submit" className="shrink-0" disabled={busy || !text.trim()}>Anotar</Button>
    </form>
  );
}
