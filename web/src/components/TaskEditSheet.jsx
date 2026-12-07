import { useEffect, useState } from 'react';
import { Button, Field, PrioritySelect, Sheet, inputClass } from './ui.jsx';

export default function TaskEditSheet({ task, onClose, onSave, onDelete }) {
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState(2);
  const [date, setDate] = useState('');

  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setPriority(task.priority);
      setDate(task.date);
    }
  }, [task]);

  async function submit(e) {
    e.preventDefault();
    if (!title.trim()) return;
    await onSave(task, { title: title.trim(), priority, date });
    onClose();
  }

  return (
    <Sheet open={!!task} onClose={onClose} title="Editar tarefa">
      <form onSubmit={submit}>
        <Field label="Título">
          <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} autoFocus />
        </Field>
        <Field label="Prioridade"><PrioritySelect value={priority} onChange={setPriority} /></Field>
        <Field label="Data">
          <input type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        <div className="mt-5 flex gap-2">
          <Button variant="danger" onClick={async () => { await onDelete(task); onClose(); }}>Excluir</Button>
          <Button type="submit" variant="primary" className="flex-1">Salvar</Button>
        </div>
      </form>
    </Sheet>
  );
}
