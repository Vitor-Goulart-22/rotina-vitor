import { formatShort, WEEKDAYS } from '../dates.js';
import { Button, Icon } from './ui.jsx';

export function ruleLabel(r) {
  if (r.rule_type === 'interval') return r.rule_value === 1 ? 'Todo dia' : `A cada ${r.rule_value} dias`;
  if (r.rule_type === 'weekly') {
    const masculine = r.rule_value === 0 || r.rule_value === 6; // domingo, sábado
    return `${masculine ? 'Todo' : 'Toda'} ${WEEKDAYS[r.rule_value].toLowerCase()}`;
  }
  return `Todo dia ${r.rule_value} do mês`;
}

export function StatusBadge({ r }) {
  if (r.status === 'overdue') {
    const n = Math.abs(r.days);
    return <span className="rounded-md bg-red-500/15 px-1.5 py-0.5 text-[11px] font-medium text-red-300">Atrasado {n} {n === 1 ? 'dia' : 'dias'}</span>;
  }
  if (r.status === 'today') {
    return <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-medium text-amber-300">Vence hoje</span>;
  }
  return (
    <span className="rounded-md bg-neutral-800 px-1.5 py-0.5 text-[11px] font-medium text-neutral-400">
      {r.days === 1 ? 'Amanhã' : `Próximo em ${r.days} dias`}
    </span>
  );
}

export function ReminderItem({ r, onComplete, onEdit }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3 animate-fade-up">
      <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onEdit?.(r)}>
        <div className="text-[15px] text-neutral-100 break-words">{r.title}</div>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-neutral-500">
          <StatusBadge r={r} />
          <span>{ruleLabel(r)}</span>
          <span>· {formatShort(r.next_due)}</span>
        </div>
      </button>
      <Button variant={r.status === 'upcoming' ? 'ghost' : 'primary'} className="shrink-0 px-3 py-1.5" onClick={() => onComplete(r)}>
        <Icon name="check" className="w-4 h-4" strokeWidth={2.5} />
        Concluir
      </Button>
    </div>
  );
}
