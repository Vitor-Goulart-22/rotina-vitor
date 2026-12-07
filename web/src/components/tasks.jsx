import { useState } from 'react';
import { addDays, relativeDay } from '../dates.js';
import { Button, Checkbox, Icon, IconButton, PRIORITIES, PrioritySelect, inputClass } from './ui.jsx';

export function sortTasks(list) {
  return [...list].sort((a, b) => (a.done - b.done) || (a.priority - b.priority) || (a.id - b.id));
}

export function TaskItem({ task, today, onToggle, onPostpone, onDelete, onEdit, showDate = false }) {
  const p = PRIORITIES[task.priority];
  return (
    <div className="group flex items-center gap-3 px-4 py-3 animate-fade-up">
      <Checkbox checked={task.done} label={`Concluir ${task.title}`} onChange={(v) => onToggle(task, v)} />
      <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onEdit?.(task)}>
        <div className={`text-[15px] break-words ${task.done ? 'text-neutral-500 line-through' : 'text-neutral-100'}`}>{task.title}</div>
        <div className="mt-0.5 flex items-center gap-2 text-[11px]">
          <span className={`rounded-md px-1.5 py-0.5 font-medium ${p.cls}`}>{p.label}</span>
          {showDate && <span className="text-neutral-500">{relativeDay(task.date, today)}</span>}
        </div>
      </button>
      {!task.done && onPostpone && (
        <button type="button" onClick={() => onPostpone(task)} title="Jogar para amanhã"
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-neutral-400 hover:bg-neutral-800 hover:text-neutral-100 active:scale-95 transition">
          <Icon name="arrowRight" className="w-4 h-4" />
          <span className="hidden sm:inline">Amanhã</span>
        </button>
      )}
      {onDelete && <IconButton icon="trash" label="Excluir tarefa" onClick={() => onDelete(task)} className="md:opacity-0 md:group-hover:opacity-100" />}
    </div>
  );
}

/** Campo rápido de nova tarefa: Enter cria; opções de prioridade e data ficam logo abaixo. */
export function TaskComposer({ today, onCreate }) {
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState(2);
  const [date, setDate] = useState(today);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    try {
      await onCreate({ title: title.trim(), priority, date: date || today });
      setTitle('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="px-3 py-3">
      <div className="flex gap-2">
        <input className={inputClass} placeholder="Nova tarefa…" value={title}
          onChange={(e) => setTitle(e.target.value)} onFocus={() => setOpen(true)} maxLength={200} />
        <Button type="submit" variant="primary" className="shrink-0 px-3" disabled={!title.trim() || busy} aria-label="Adicionar tarefa">
          <Icon name="plus" className="w-5 h-5" />
        </Button>
      </div>
      {open && (
        <div className="mt-2 flex flex-wrap items-center gap-2 animate-fade-up">
          <div className="flex-1 min-w-[200px]"><PrioritySelect value={priority} onChange={setPriority} /></div>
          <div className="flex gap-1">
            <DateChip active={date === today} onClick={() => setDate(today)}>Hoje</DateChip>
            <DateChip active={date === addDays(today, 1)} onClick={() => setDate(addDays(today, 1))}>Amanhã</DateChip>
            <input type="date" value={date} min={today} onChange={(e) => setDate(e.target.value)}
              className="rounded-xl border border-neutral-800 bg-neutral-950 px-2 py-1 text-xs text-neutral-300" />
          </div>
        </div>
      )}
    </form>
  );
}

function DateChip({ active, children, ...props }) {
  return (
    <button type="button" {...props}
      className={`rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${active ? 'bg-emerald-500/15 text-emerald-300' : 'bg-neutral-950 border border-neutral-800 text-neutral-400'}`}>
      {children}
    </button>
  );
}
