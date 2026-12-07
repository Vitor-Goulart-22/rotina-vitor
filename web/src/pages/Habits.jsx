import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Button, Card, Empty, Field, Icon, IconButton, SectionTitle, Sheet, Spinner, inputClass, useToast } from '../components/ui.jsx';
import { HabitRow } from '../components/habits.jsx';

const COLORS = ['#22c55e', '#10b981', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899', '#f43f5e', '#f97316', '#eab308', '#a3a3a3'];
const ICON_SUGGESTIONS = ['💧', '🏃', '📚', '🧘', '💪', '🥗', '😴', '🦷', '💊', '✍️', '🎸', '🚭'];

export default function Habits() {
  const toast = useToast();
  const [habits, setHabits] = useState(null);
  const [archived, setArchived] = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState(null); // null | {} (novo) | habit

  const load = useCallback(async () => {
    try {
      setHabits(await api.get('/api/habits'));
    } catch (err) {
      toast(err.message, { type: 'error' });
    }
  }, [toast]);

  const loadArchived = useCallback(async () => {
    setArchived(await api.get('/api/habits?archived=1'));
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (showArchived) loadArchived(); }, [showArchived, loadArchived]);

  async function toggle(habit, done, date) {
    const target = date || habit.last7[habit.last7.length - 1].date;
    setHabits((list) => list.map((h) => (h.id === habit.id ? {
      ...h,
      done_today: target === h.last7[h.last7.length - 1].date ? done : h.done_today,
      last7: h.last7.map((x) => (x.date === target ? { ...x, done } : x)),
    } : h)));
    try {
      const updated = await api.post(`/api/habits/${habit.id}/toggle`, { date: target, done });
      setHabits((list) => list.map((h) => (h.id === updated.id ? updated : h)));
    } catch (err) {
      toast(err.message, { type: 'error' });
      load();
    }
  }

  async function save(form) {
    try {
      if (form.id) await api.patch(`/api/habits/${form.id}`, form);
      else await api.post('/api/habits', form);
      setEditing(null);
      load();
    } catch (err) {
      toast(err.message, { type: 'error' });
    }
  }

  async function setArchivedFlag(habit, value) {
    await api.patch(`/api/habits/${habit.id}`, { archived: value });
    setEditing(null);
    toast(value ? 'Hábito arquivado.' : 'Hábito restaurado.');
    load();
    if (showArchived) loadArchived();
  }

  async function remove(habit) {
    if (!window.confirm(`Excluir "${habit.name}" e todo o histórico? Isso não pode ser desfeito.`)) return;
    await api.del(`/api/habits/${habit.id}`);
    setEditing(null);
    toast('Hábito excluído.');
    load();
    if (showArchived) loadArchived();
  }

  if (!habits) return <Spinner />;

  return (
    <div className="space-y-6 pt-6 md:pt-10">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Hábitos</h1>
          <p className="text-sm text-neutral-500">Toque nos quadradinhos para corrigir dias anteriores.</p>
        </div>
        <Button variant="primary" onClick={() => setEditing({})}><Icon name="plus" className="w-4 h-4" /> Novo</Button>
      </header>

      <Card className="divide-y divide-neutral-800/70">
        {habits.length === 0 ? <Empty>Crie seu primeiro hábito para começar uma sequência. 🔥</Empty> : habits.map((h) => (
          <HabitRow key={h.id} habit={h}
            onToggle={(habit, v) => toggle(habit, v)}
            onToggleDate={(habit, date, v) => toggle(habit, v, date)}
            right={<IconButton icon="edit" label="Editar hábito" onClick={() => setEditing(h)} />} />
        ))}
      </Card>

      {habits.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {habits.map((h) => (
            <Card key={h.id} className="px-3 py-3">
              <div className="truncate text-xs text-neutral-400">{h.icon} {h.name}</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-lg font-semibold tabular-nums text-orange-300">{h.streak_atual}</span>
                <span className="text-[11px] text-neutral-500">atual · recorde {h.melhor_streak} · {h.total} no total</span>
              </div>
            </Card>
          ))}
        </div>
      )}

      <div>
        <button type="button" onClick={() => setShowArchived((v) => !v)} className="px-1 text-xs text-neutral-500 hover:text-neutral-300">
          {showArchived ? 'Ocultar arquivados' : 'Mostrar arquivados'}
        </button>
        {showArchived && (
          <div className="mt-2">
            <SectionTitle>Arquivados</SectionTitle>
            <Card className="divide-y divide-neutral-800/70">
              {archived === null ? <Spinner /> : archived.length === 0 ? <Empty>Nenhum hábito arquivado.</Empty> : archived.map((h) => (
                <div key={h.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="flex-1 truncate text-neutral-400">{h.icon} {h.name}</span>
                  <Button className="px-3 py-1.5 text-xs" onClick={() => setArchivedFlag(h, false)}>Restaurar</Button>
                  <IconButton icon="trash" label="Excluir" onClick={() => remove(h)} />
                </div>
              ))}
            </Card>
          </div>
        )}
      </div>

      <HabitSheet habit={editing} onClose={() => setEditing(null)} onSave={save}
        onArchive={(h) => setArchivedFlag(h, true)} onDelete={remove} />
    </div>
  );
}

function HabitSheet({ habit, onClose, onSave, onArchive, onDelete }) {
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('');
  const [color, setColor] = useState(COLORS[0]);

  useEffect(() => {
    if (habit) {
      setName(habit.name || '');
      setIcon(habit.icon || '');
      setColor(habit.color || COLORS[0]);
    }
  }, [habit]);

  const isNew = habit && !habit.id;

  return (
    <Sheet open={!!habit} onClose={onClose} title={isNew ? 'Novo hábito' : 'Editar hábito'}>
      <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSave({ id: habit.id, name: name.trim(), icon, color }); }}>
        <Field label="Nome">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Beber 2L de água" maxLength={80} autoFocus />
        </Field>
        <Field label="Ícone (opcional)">
          <div className="flex gap-2">
            <input className={`${inputClass} w-16 text-center`} value={icon} onChange={(e) => setIcon(e.target.value.slice(0, 8))} placeholder="🙂" />
            <div className="flex flex-wrap gap-1">
              {ICON_SUGGESTIONS.map((s) => (
                <button key={s} type="button" onClick={() => setIcon(icon === s ? '' : s)}
                  className={`h-9 w-9 rounded-lg text-lg transition ${icon === s ? 'bg-neutral-700' : 'hover:bg-neutral-800'}`}>{s}</button>
              ))}
            </div>
          </div>
        </Field>
        <Field label="Cor">
          <div className="flex flex-wrap gap-2">
            {COLORS.map((c) => (
              <button key={c} type="button" aria-label={`Cor ${c}`} onClick={() => setColor(c)}
                className={`h-8 w-8 rounded-full transition ${color === c ? 'ring-2 ring-offset-2 ring-offset-neutral-900 ring-white/80 scale-110' : ''}`}
                style={{ backgroundColor: c }} />
            ))}
          </div>
        </Field>
        <div className="mt-5 flex gap-2">
          {!isNew && (
            <>
              <IconButton icon="archive" label="Arquivar" onClick={() => onArchive(habit)} className="bg-neutral-800" />
              <IconButton icon="trash" label="Excluir" onClick={() => onDelete(habit)} className="bg-red-500/15 text-red-300" />
            </>
          )}
          <Button type="submit" variant="primary" className="flex-1" disabled={!name.trim()}>Salvar</Button>
        </div>
      </form>
    </Sheet>
  );
}
