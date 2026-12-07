import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { WEEKDAYS, formatShortYear } from '../dates.js';
import { Button, Card, Empty, Field, Icon, SectionTitle, Sheet, Spinner, inputClass, useToast } from '../components/ui.jsx';
import { ReminderItem, ruleLabel } from '../components/reminders.jsx';

const RULES = [
  { id: 'interval', label: 'A cada X dias' },
  { id: 'weekly', label: 'Semanal' },
  { id: 'monthly', label: 'Mensal' },
];

export default function Reminders() {
  const toast = useToast();
  const [list, setList] = useState(null);
  const [archived, setArchived] = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    try {
      setList(await api.get('/api/reminders'));
    } catch (err) {
      toast(err.message, { type: 'error' });
    }
  }, [toast]);

  const loadArchived = useCallback(async () => setArchived(await api.get('/api/reminders?archived=1')), []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (showArchived) loadArchived(); }, [showArchived, loadArchived]);

  async function complete(r) {
    try {
      const updated = await api.post(`/api/reminders/${r.id}/complete`);
      setList((l) => l.map((x) => (x.id === r.id ? updated : x)).sort((a, b) => a.next_due.localeCompare(b.next_due)));
      toast(`Concluído! Próximo: ${formatShortYear(updated.next_due)}`, {
        action: { label: 'Desfazer', onClick: async () => { await api.post(`/api/reminders/${r.id}/undo`); load(); } },
      });
    } catch (err) {
      toast(err.message, { type: 'error' });
    }
  }

  async function save(form) {
    try {
      if (form.id) await api.patch(`/api/reminders/${form.id}`, form);
      else await api.post('/api/reminders', form);
      setEditing(null);
      load();
    } catch (err) {
      toast(err.message, { type: 'error' });
    }
  }

  async function setArchivedFlag(r, value) {
    await api.patch(`/api/reminders/${r.id}`, { archived: value });
    setEditing(null);
    toast(value ? 'Lembrete arquivado.' : 'Lembrete restaurado.');
    load();
    if (showArchived) loadArchived();
  }

  async function remove(r) {
    if (!window.confirm(`Excluir "${r.title}" e o histórico?`)) return;
    await api.del(`/api/reminders/${r.id}`);
    setEditing(null);
    load();
    if (showArchived) loadArchived();
  }

  if (!list) return <Spinner />;

  const due = list.filter((r) => r.status !== 'upcoming');
  const upcoming = list.filter((r) => r.status === 'upcoming');

  return (
    <div className="space-y-6 pt-6 md:pt-10">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Lembretes</h1>
          <p className="text-sm text-neutral-500">Coisas que se repetem, mas não todo dia.</p>
        </div>
        <Button variant="primary" onClick={() => setEditing({})}><Icon name="plus" className="w-4 h-4" /> Novo</Button>
      </header>

      {list.length === 0 && (
        <Card><Empty>Ex.: trocar a água do filtro a cada 15 dias, pagar a internet todo dia 10…</Empty></Card>
      )}

      {due.length > 0 && (
        <div>
          <SectionTitle>Pendentes</SectionTitle>
          <Card className="divide-y divide-neutral-800/70">
            {due.map((r) => <ReminderItem key={r.id} r={r} onComplete={complete} onEdit={setEditing} />)}
          </Card>
        </div>
      )}

      {upcoming.length > 0 && (
        <div>
          <SectionTitle>Próximos</SectionTitle>
          <Card className="divide-y divide-neutral-800/70">
            {upcoming.map((r) => <ReminderItem key={r.id} r={r} onComplete={complete} onEdit={setEditing} />)}
          </Card>
        </div>
      )}

      <div>
        <button type="button" onClick={() => setShowArchived((v) => !v)} className="px-1 text-xs text-neutral-500 hover:text-neutral-300">
          {showArchived ? 'Ocultar arquivados' : 'Mostrar arquivados'}
        </button>
        {showArchived && (
          <Card className="mt-2 divide-y divide-neutral-800/70">
            {archived === null ? <Spinner /> : archived.length === 0 ? <Empty>Nenhum lembrete arquivado.</Empty> : archived.map((r) => (
              <div key={r.id} className="flex items-center gap-3 px-4 py-3">
                <div className="flex-1 min-w-0">
                  <div className="truncate text-neutral-400">{r.title}</div>
                  <div className="text-[11px] text-neutral-600">{ruleLabel(r)}</div>
                </div>
                <Button className="px-3 py-1.5 text-xs" onClick={() => setArchivedFlag(r, false)}>Restaurar</Button>
              </div>
            ))}
          </Card>
        )}
      </div>

      <ReminderSheet reminder={editing} onClose={() => setEditing(null)} onSave={save}
        onArchive={(r) => setArchivedFlag(r, true)} onDelete={remove} />
    </div>
  );
}

function ReminderSheet({ reminder, onClose, onSave, onArchive, onDelete }) {
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [ruleType, setRuleType] = useState('interval');
  const [ruleValue, setRuleValue] = useState(15);
  const [nextDue, setNextDue] = useState('');
  const [history, setHistory] = useState(null);

  useEffect(() => {
    if (!reminder) return;
    setTitle(reminder.title || '');
    setNotes(reminder.notes || '');
    setRuleType(reminder.rule_type || 'interval');
    setRuleValue(reminder.rule_value ?? 15);
    setNextDue(reminder.next_due || '');
    setHistory(null);
    if (reminder.id) api.get(`/api/reminders/${reminder.id}/history`).then(setHistory).catch(() => setHistory([]));
  }, [reminder]);

  const isNew = reminder && !reminder.id;

  function changeType(type) {
    setRuleType(type);
    if (type === 'interval') setRuleValue(15);
    if (type === 'weekly') setRuleValue(1);
    if (type === 'monthly') setRuleValue(10);
    // Regra nova: deixa o servidor calcular a próxima data, a menos que o usuário escolha outra.
    setNextDue('');
  }

  function submit(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const body = { title: title.trim(), notes, rule_type: ruleType, rule_value: Number(ruleValue) };
    if (reminder.id) body.id = reminder.id;
    const ruleChanged = !isNew && (ruleType !== reminder.rule_type || Number(ruleValue) !== reminder.rule_value);
    // Só manda a data se o usuário a definiu e (sendo edição) ela mudou ou a regra é a mesma.
    if (nextDue && (isNew || nextDue !== reminder.next_due || !ruleChanged)) body.next_due = nextDue;
    onSave(body);
  }

  return (
    <Sheet open={!!reminder} onClose={onClose} title={isNew ? 'Novo lembrete' : 'Editar lembrete'}>
      <form onSubmit={submit}>
        <Field label="O que lembrar">
          <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Trocar roupa de cama" maxLength={120} autoFocus />
        </Field>
        <Field label="Repetição">
          <div className="flex gap-1 rounded-xl border border-neutral-800 bg-neutral-950 p-1">
            {RULES.map((r) => (
              <button key={r.id} type="button" onClick={() => changeType(r.id)}
                className={`flex-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium transition ${ruleType === r.id ? 'bg-neutral-800 text-neutral-100' : 'text-neutral-500'}`}>
                {r.label}
              </button>
            ))}
          </div>
        </Field>
        {ruleType === 'interval' && (
          <Field label="A cada quantos dias?">
            <input type="number" min={1} max={3650} className={inputClass} value={ruleValue} onChange={(e) => setRuleValue(e.target.value)} required />
          </Field>
        )}
        {ruleType === 'weekly' && (
          <Field label="Dia da semana">
            <select className={inputClass} value={ruleValue} onChange={(e) => setRuleValue(Number(e.target.value))}>
              {WEEKDAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
            </select>
          </Field>
        )}
        {ruleType === 'monthly' && (
          <Field label="Dia do mês" hint="Em meses mais curtos (ex.: dia 31), vence no último dia do mês.">
            <input type="number" min={1} max={31} className={inputClass} value={ruleValue} onChange={(e) => setRuleValue(e.target.value)} required />
          </Field>
        )}
        <Field label="Próximo vencimento" hint={nextDue ? undefined : 'Vazio = calcula automaticamente a partir de hoje.'}>
          <input type="date" className={inputClass} value={nextDue} onChange={(e) => setNextDue(e.target.value)} />
        </Field>
        <Field label="Observações (opcional)">
          <textarea className={`${inputClass} resize-y`} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
        </Field>

        {!isNew && (
          <div className="mb-3">
            <span className="mb-1.5 flex items-center gap-1 text-xs font-medium text-neutral-400"><Icon name="history" className="w-3.5 h-3.5" /> Histórico</span>
            {history === null ? <p className="text-xs text-neutral-600">Carregando…</p> : history.length === 0 ? (
              <p className="text-xs text-neutral-600">Ainda não foi concluído.</p>
            ) : (
              <ul className="max-h-32 space-y-1 overflow-y-auto text-xs text-neutral-400">
                {history.map((h) => (
                  <li key={h.id}>
                    Concluído em {formatShortYear(h.done_date)}
                    {h.done_date !== h.due_date && <span className="text-neutral-600"> (vencia {formatShortYear(h.due_date)})</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="mt-5 flex gap-2">
          {!isNew && (
            <>
              <Button onClick={() => onArchive(reminder)} aria-label="Arquivar"><Icon name="archive" className="w-4 h-4" /></Button>
              <Button variant="danger" onClick={() => onDelete(reminder)} aria-label="Excluir"><Icon name="trash" className="w-4 h-4" /></Button>
            </>
          )}
          <Button type="submit" variant="primary" className="flex-1" disabled={!title.trim()}>Salvar</Button>
        </div>
      </form>
    </Sheet>
  );
}
