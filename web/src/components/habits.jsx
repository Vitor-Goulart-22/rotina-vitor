import { weekdayLetter, formatShort } from '../dates.js';
import { Checkbox, Icon } from './ui.jsx';

/** Mini histórico dos últimos 7 dias (o último é hoje). Toque num dia para corrigir. */
export function Last7({ habit, onToggleDate }) {
  return (
    <div className="flex items-center gap-1">
      {habit.last7.map((d, i) => {
        const isToday = i === habit.last7.length - 1;
        return (
          <button key={d.date} type="button"
            onClick={onToggleDate ? () => onToggleDate(habit, d.date, !d.done) : undefined}
            disabled={!onToggleDate}
            title={`${formatShort(d.date)}${d.done ? ' — feito' : ''}`}
            className="flex flex-col items-center gap-0.5 disabled:cursor-default">
            <span className={`text-[9px] leading-none ${isToday ? 'text-neutral-300' : 'text-neutral-600'}`}>{weekdayLetter(d.date)}</span>
            <span className={`block h-3.5 w-3.5 rounded-[4px] transition-colors ${isToday && !d.done ? 'ring-1 ring-neutral-500' : ''}`}
              style={{ backgroundColor: d.done ? habit.color : '#262626' }} />
          </button>
        );
      })}
    </div>
  );
}

export function StreakBadge({ habit }) {
  const active = habit.streak_atual > 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs tabular-nums ${active ? 'text-orange-300' : 'text-neutral-600'}`}
      title={`Sequência atual: ${habit.streak_atual} · Recorde: ${habit.melhor_streak}`}>
      <Icon name="flame" className="w-3.5 h-3.5" />
      {habit.streak_atual}
    </span>
  );
}

export function HabitRow({ habit, onToggle, onToggleDate, right, compact = false }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <Checkbox checked={habit.done_today} color={habit.color} size={compact ? 'md' : 'lg'}
        label={`Marcar ${habit.name}`} onChange={(v) => onToggle(habit, v)} />
      <div className="min-w-0 flex-1">
        <div className={`truncate text-[15px] ${habit.done_today ? 'text-neutral-400' : 'text-neutral-100'}`}>
          {habit.icon && <span className="mr-1.5">{habit.icon}</span>}
          {habit.name}
        </div>
        <div className="mt-0.5 flex items-center gap-2">
          <StreakBadge habit={habit} />
          <span className="text-[11px] text-neutral-600">recorde {habit.melhor_streak}</span>
        </div>
      </div>
      <Last7 habit={habit} onToggleDate={onToggleDate} />
      {right}
    </div>
  );
}
