import { useEffect, useRef, useState } from 'react';

/**
 * Salva automaticamente `value` após `delay` ms sem digitação.
 * Retorna o status: 'idle' | 'saving' | 'saved' | 'error'.
 * Também salva imediatamente ao desmontar se houver alteração pendente.
 */
export function useAutosave(value, save, { delay = 800, enabled = true } = {}) {
  const [status, setStatus] = useState('idle');
  const lastSaved = useRef(value);
  const latest = useRef(value);
  const saveRef = useRef(save);
  saveRef.current = save;
  latest.current = value;

  // Quando "enabled" muda (ex.: troca de data no diário), o valor carregado vira a base.
  useEffect(() => {
    lastSaved.current = latest.current;
    setStatus('idle');
  }, [enabled]);

  useEffect(() => {
    if (!enabled || value === lastSaved.current) return undefined;
    setStatus('pending');
    const timer = setTimeout(async () => {
      setStatus('saving');
      try {
        await saveRef.current(value);
        lastSaved.current = value;
        setStatus('saved');
      } catch {
        setStatus('error');
      }
    }, delay);
    return () => clearTimeout(timer);
  }, [value, delay, enabled]);

  useEffect(() => () => {
    if (latest.current !== lastSaved.current) saveRef.current(latest.current).catch(() => {});
  }, []);

  return status;
}

export function saveStatusLabel(status) {
  return { pending: 'Editando…', saving: 'Salvando…', saved: 'Salvo', error: 'Erro ao salvar' }[status] || '';
}
