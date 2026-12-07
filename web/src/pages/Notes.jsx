import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { addDays, formatLong, formatShortYear, formatSqlDateTime, relativeDay } from '../dates.js';
import { Button, Card, Empty, Icon, IconButton, SectionTitle, Spinner, inputClass, useToast } from '../components/ui.jsx';
import { JournalEditor } from '../components/journal.jsx';

export default function Notes({ onLogout }) {
  const [view, setView] = useState(() => (window.location.hash.includes('notas?rapidas') ? 'notes' : 'journal'));
  const [today, setToday] = useState(null);

  useEffect(() => {
    api.get('/api/health').then((h) => setToday(h.today));
  }, []);

  return (
    <div className="space-y-6 pt-6 md:pt-10">
      <header className="flex items-end justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Notas</h1>
        <button type="button" onClick={onLogout} className="md:hidden flex items-center gap-1 text-xs text-neutral-600 hover:text-neutral-300">
          <Icon name="logout" className="w-4 h-4" /> Sair
        </button>
      </header>
      <div className="flex gap-1 rounded-xl border border-neutral-800 bg-neutral-900/60 p-1">
        {[['journal', 'Diário'], ['notes', 'Notas rápidas']].map(([id, label]) => (
          <button key={id} type="button" onClick={() => setView(id)}
            className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${view === id ? 'bg-neutral-800 text-neutral-100' : 'text-neutral-500'}`}>
            {label}
          </button>
        ))}
      </div>
      {!today ? <Spinner /> : view === 'journal' ? <Journal today={today} /> : <QuickNotes />}
    </div>
  );
}

// ---------- Diário ----------
function Journal({ today }) {
  const [date, setDate] = useState(today);
  const [entries, setEntries] = useState(null);

  const loadEntries = useCallback(() => api.get('/api/journal?limit=90').then(setEntries), []);
  useEffect(() => { loadEntries(); }, [loadEntries]);

  return (
    <div className="space-y-6">
      <Card className="p-3">
        <div className="mb-3 flex items-center gap-2">
          <IconButton icon="chevronLeft" label="Dia anterior" onClick={() => setDate(addDays(date, -1))} />
          <div className="flex-1 text-center">
            <div className="text-sm font-medium">{formatLong(date)}</div>
            <div className="text-[11px] text-neutral-500">{relativeDay(date, today)}</div>
          </div>
          <IconButton icon="chevronRight" label="Próximo dia" onClick={() => setDate(addDays(date, 1))}
            disabled={date >= today} className="disabled:opacity-30 disabled:pointer-events-none" />
        </div>
        <div className="mb-2 flex justify-end gap-2">
          {date !== today && <button type="button" className="text-xs text-emerald-400" onClick={() => setDate(today)}>Ir para hoje</button>}
          <input type="date" max={today} value={date} onChange={(e) => e.target.value && setDate(e.target.value)}
            className="rounded-lg border border-neutral-800 bg-neutral-950 px-2 py-1 text-xs text-neutral-400" />
        </div>
        <JournalEditor key={date} date={date} rows={8} onSaved={loadEntries} />
      </Card>

      <div>
        <SectionTitle>Entradas do diário</SectionTitle>
        <Card className="divide-y divide-neutral-800/70">
          {entries === null ? <Spinner /> : entries.length === 0 ? <Empty>O diário ainda está vazio.</Empty> : entries.map((e) => (
            <button key={e.date} type="button" onClick={() => { setDate(e.date); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
              className={`block w-full px-4 py-3 text-left transition hover:bg-neutral-800/40 ${e.date === date ? 'bg-neutral-800/40' : ''}`}>
              <div className="text-xs font-medium text-neutral-400">{formatShortYear(e.date)} · {relativeDay(e.date, today)}</div>
              <div className="mt-0.5 line-clamp-2 text-sm text-neutral-300">{e.preview}</div>
            </button>
          ))}
        </Card>
      </div>
    </div>
  );
}

// ---------- Notas rápidas ----------
const URL_RE = /(https?:\/\/[^\s<]+)/g;

function Linkify({ text }) {
  const parts = text.split(URL_RE);
  return parts.map((part, i) => (i % 2 === 1 ? (
    <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="text-emerald-400 underline underline-offset-2 break-all">{part}</a>
  ) : <span key={i}>{part}</span>));
}

function QuickNotes() {
  const toast = useToast();
  const [notes, setNotes] = useState(null);
  const [q, setQ] = useState('');
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const searchTimer = useRef();

  const load = useCallback(async (query = '') => {
    const url = query ? `/api/notes?q=${encodeURIComponent(query)}` : '/api/notes';
    setNotes(await api.get(url));
  }, []);

  useEffect(() => { load(); }, [load]);

  function onSearch(value) {
    setQ(value);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => load(value.trim()), 250);
  }

  async function create(e) {
    e.preventDefault();
    if (!draft.trim()) return;
    try {
      const note = await api.post('/api/notes', { content: draft.trim() });
      setDraft('');
      if (!q) setNotes((n) => [note, ...n]);
      else load(q);
    } catch (err) {
      toast(err.message, { type: 'error' });
    }
  }

  async function saveEdit(note) {
    if (!editText.trim()) return;
    try {
      const updated = await api.patch(`/api/notes/${note.id}`, { content: editText.trim() });
      setNotes((n) => [updated, ...n.filter((x) => x.id !== note.id)]);
      setEditingId(null);
    } catch (err) {
      toast(err.message, { type: 'error' });
    }
  }

  async function remove(note) {
    if (!window.confirm('Excluir esta nota?')) return;
    await api.del(`/api/notes/${note.id}`);
    setNotes((n) => n.filter((x) => x.id !== note.id));
  }

  return (
    <div className="space-y-4">
      <form onSubmit={create}>
        <Card className="p-3">
          <textarea className={`${inputClass} resize-y`} rows={3} placeholder="Ideia, link, lembrete solto…" value={draft}
            onChange={(e) => setDraft(e.target.value)} maxLength={5000}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) create(e); }} />
          <div className="mt-2 flex justify-end">
            <Button type="submit" variant="primary" disabled={!draft.trim()}><Icon name="plus" className="w-4 h-4" /> Salvar nota</Button>
          </div>
        </Card>
      </form>

      <div className="relative">
        <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 w-4 h-4 -translate-y-1/2 text-neutral-500" />
        <input className={`${inputClass} pl-9`} placeholder="Buscar nas notas…" value={q} onChange={(e) => onSearch(e.target.value)} />
      </div>

      {notes === null ? <Spinner /> : notes.length === 0 ? (
        <Card><Empty>{q ? 'Nada encontrado.' : 'Nenhuma nota ainda.'}</Empty></Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {notes.map((n) => (
            <Card key={n.id} className="group flex flex-col p-4 animate-fade-up">
              {editingId === n.id ? (
                <>
                  <textarea className={`${inputClass} resize-y`} rows={4} value={editText} autoFocus
                    onChange={(e) => setEditText(e.target.value)} maxLength={5000} />
                  <div className="mt-2 flex justify-end gap-2">
                    <Button variant="ghost" onClick={() => setEditingId(null)}>Cancelar</Button>
                    <Button variant="primary" onClick={() => saveEdit(n)}>Salvar</Button>
                  </div>
                </>
              ) : (
                <>
                  <p className="flex-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-neutral-200"><Linkify text={n.content} /></p>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-[11px] text-neutral-600" title={`Criada em ${formatSqlDateTime(n.created_at)}`}>
                      {n.updated_at !== n.created_at ? 'Editada ' : ''}{formatSqlDateTime(n.updated_at)}
                    </span>
                    <div className="flex md:opacity-0 md:group-hover:opacity-100 transition">
                      <IconButton icon="edit" label="Editar" onClick={() => { setEditingId(n.id); setEditText(n.content); }} />
                      <IconButton icon="trash" label="Excluir" onClick={() => remove(n)} />
                    </div>
                  </div>
                </>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
