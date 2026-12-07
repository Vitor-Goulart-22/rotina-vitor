import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { saveStatusLabel, useAutosave } from '../hooks.js';
import { inputClass } from './ui.jsx';

/**
 * Editor do resumo do dia de uma data. Use com key={date} para recarregar ao trocar de data.
 * Salva sozinho enquanto você digita.
 */
export function JournalEditor({ date, initial, rows = 4, placeholder = 'Como foi o dia? Reflexões, aprendizados, o que ficou pra amanhã…', onSaved }) {
  const [content, setContent] = useState(initial ?? '');
  const [loaded, setLoaded] = useState(initial !== undefined);

  useEffect(() => {
    if (initial !== undefined) return;
    let alive = true;
    api.get(`/api/journal/${date}`).then((j) => {
      if (!alive) return;
      setContent(j.content || '');
      setLoaded(true);
    });
    return () => { alive = false; };
  }, [date, initial]);

  const status = useAutosave(content, async (value) => {
    const saved = await api.put(`/api/journal/${date}`, { content: value });
    onSaved?.(saved);
  }, { enabled: loaded });

  return (
    <div>
      <textarea className={`${inputClass} resize-y leading-relaxed`} rows={rows} placeholder={loaded ? placeholder : 'Carregando…'}
        disabled={!loaded} value={content} onChange={(e) => setContent(e.target.value)} maxLength={20000} />
      <div className="mt-1 h-4 text-right text-[11px] text-neutral-500">{saveStatusLabel(status)}</div>
    </div>
  );
}
