import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

// ---------- Ícones (SVG inline, sem dependências) ----------
const paths = {
  sun: 'M12 3v2m0 14v2m9-9h-2M5 12H3m15.36 6.36-1.42-1.42M7.05 7.05 5.64 5.64m12.72 0-1.41 1.41M7.05 16.95l-1.41 1.41M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  flame: 'M12 21c-3.87 0-7-2.69-7-6.5 0-2.9 1.9-5.06 3.5-6.5.3 1.9 1.2 3 2.5 3.5C10.5 8 11.5 5 14 3c.4 2.6 1.8 4.2 3.2 5.8C18.4 10.2 19 12 19 14.5 19 18.31 15.87 21 12 21Z',
  bell: 'M15 17h5l-1.4-1.4A2 2 0 0 1 18 14.16V11a6 6 0 0 0-4-5.66V5a2 2 0 1 0-4 0v.34A6 6 0 0 0 6 11v3.16a2 2 0 0 1-.6 1.43L4 17h5m6 0a3 3 0 1 1-6 0m6 0H9',
  note: 'M8 7h8M8 11h8M8 15h5M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  plus: 'M12 5v14M5 12h14',
  x: 'M6 6l12 12M18 6 6 18',
  trash: 'M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3',
  edit: 'M4 20h4L19 9l-4-4L4 16v4Zm10-14 4 4',
  arrowRight: 'M5 12h14m-5-5 5 5-5 5',
  chevronLeft: 'm15 18-6-6 6-6',
  chevronRight: 'm9 18 6-6-6-6',
  archive: 'M4 7h16v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7Zm-1-3h18v3H3V4Zm7 7h4',
  undo: 'M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  search: 'm21 21-4.35-4.35M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z',
  logout: 'M15 17l5-5-5-5m5 5H9m4 9H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h8',
  more: 'M12 6h.01M12 12h.01M12 18h.01',
  history: 'M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5m4-1v5l3 3',
};

export function Icon({ name, className = 'w-5 h-5', strokeWidth = 2 }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}

// ---------- Blocos básicos ----------
export function Card({ className = '', children, ...props }) {
  return (
    <section className={`rounded-2xl border border-neutral-800/80 bg-neutral-900/60 ${className}`} {...props}>
      {children}
    </section>
  );
}

export function SectionTitle({ children, right }) {
  return (
    <div className="flex items-center justify-between px-1 mb-2">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">{children}</h2>
      {right}
    </div>
  );
}

const btnVariants = {
  primary: 'bg-emerald-500 text-neutral-950 hover:bg-emerald-400 font-semibold',
  ghost: 'text-neutral-300 hover:bg-neutral-800',
  subtle: 'bg-neutral-800 text-neutral-200 hover:bg-neutral-700',
  danger: 'bg-red-500/15 text-red-300 hover:bg-red-500/25',
};

export function Button({ variant = 'subtle', className = '', ...props }) {
  return (
    <button type="button"
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-sm transition active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none ${btnVariants[variant]} ${className}`}
      {...props} />
  );
}

export function IconButton({ icon, label, className = '', iconClass = 'w-4.5 h-4.5', ...props }) {
  return (
    <button type="button" aria-label={label} title={label}
      className={`inline-flex items-center justify-center rounded-lg p-2 text-neutral-400 hover:text-neutral-100 hover:bg-neutral-800 transition active:scale-95 ${className}`}
      {...props}>
      <Icon name={icon} className={iconClass} />
    </button>
  );
}

export const inputClass = 'w-full rounded-xl border border-neutral-800 bg-neutral-950 px-3 py-2.5 text-neutral-100 placeholder:text-neutral-600 outline-none focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20 transition';

export function Checkbox({ checked, onChange, color = '#22c55e', size = 'md', label }) {
  const [pop, setPop] = useState(false);
  const dim = size === 'lg' ? 'w-8 h-8' : 'w-6 h-6';
  return (
    <button type="button" role="checkbox" aria-checked={checked} aria-label={label}
      onClick={() => { setPop(true); onChange(!checked); }}
      onAnimationEnd={() => setPop(false)}
      className={`${dim} shrink-0 rounded-full border-2 flex items-center justify-center transition-colors ${pop ? 'animate-pop' : ''}`}
      style={checked ? { backgroundColor: color, borderColor: color } : { borderColor: '#404040' }}>
      {checked && <Icon name="check" className={size === 'lg' ? 'w-5 h-5 text-neutral-950' : 'w-4 h-4 text-neutral-950'} strokeWidth={3} />}
    </button>
  );
}

export const PRIORITIES = {
  1: { label: 'Alta', short: 'A', cls: 'text-red-300 bg-red-500/15', dot: 'bg-red-400' },
  2: { label: 'Média', short: 'M', cls: 'text-amber-300 bg-amber-500/15', dot: 'bg-amber-400' },
  3: { label: 'Baixa', short: 'B', cls: 'text-sky-300 bg-sky-500/15', dot: 'bg-sky-400' },
};

export function PrioritySelect({ value, onChange }) {
  return (
    <div className="flex gap-1 rounded-xl bg-neutral-950 border border-neutral-800 p-1">
      {[1, 2, 3].map((p) => (
        <button key={p} type="button" onClick={() => onChange(p)}
          className={`flex-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${value === p ? PRIORITIES[p].cls : 'text-neutral-500 hover:text-neutral-300'}`}>
          {PRIORITIES[p].label}
        </button>
      ))}
    </div>
  );
}

export function Empty({ children }) {
  return <p className="px-4 py-6 text-center text-sm text-neutral-500">{children}</p>;
}

export function Spinner() {
  return (
    <div className="flex justify-center py-10">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-neutral-700 border-t-emerald-400" />
    </div>
  );
}

// ---------- Folha/modal (bottom sheet no celular, diálogo centralizado no desktop) ----------
export function Sheet({ open, onClose, title, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full md:max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl md:rounded-2xl border border-neutral-800 bg-neutral-900 p-5 pb-safe animate-fade-up">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold">{title}</h3>
          <IconButton icon="x" label="Fechar" onClick={onClose} />
        </div>
        <div className="pb-4">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, children, hint }) {
  return (
    <label className="block mb-3">
      <span className="mb-1.5 block text-xs font-medium text-neutral-400">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-neutral-500">{hint}</span>}
    </label>
  );
}

// ---------- Toasts ----------
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);
  const push = useCallback((message, opts = {}) => {
    const id = ++idRef.current;
    setToasts((t) => [...t, { id, message, type: opts.type || 'info', action: opts.action }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), opts.duration || 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 md:bottom-6 z-[60] flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div key={t.id}
            className={`pointer-events-auto flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm shadow-lg animate-fade-up ${t.type === 'error' ? 'bg-red-950 text-red-200 border border-red-900' : 'bg-neutral-800 text-neutral-100 border border-neutral-700'}`}>
            <span>{t.message}</span>
            {t.action && (
              <button type="button" className="font-semibold text-emerald-400"
                onClick={() => { t.action.onClick(); setToasts((x) => x.filter((y) => y.id !== t.id)); }}>
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/** Confirmação simples nativa (rápida e funciona bem no celular). */
export function confirmAction(message) {
  return window.confirm(message);
}
