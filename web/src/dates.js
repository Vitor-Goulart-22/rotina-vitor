// As datas vêm do servidor como "YYYY-MM-DD" já no fuso America/Campo_Grande.
// Aqui só formatamos/somamos dias de calendário — nunca descobrimos "hoje" no navegador.

function toUTC(d) {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, day));
}

function fromUTC(dt) {
  return dt.toISOString().slice(0, 10);
}

export function addDays(d, n) {
  const dt = toUTC(d);
  dt.setUTCDate(dt.getUTCDate() + n);
  return fromUTC(dt);
}

export function diffDays(a, b) {
  return Math.round((toUTC(b) - toUTC(a)) / 86400000);
}

const fmtLong = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
const fmtShort = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', day: '2-digit', month: '2-digit' });
const fmtShortYear = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' });
const fmtWeekdayLetter = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'narrow' });
const fmtWeekdayShort = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'short' });

export const formatLong = (d) => {
  const s = fmtLong.format(toUTC(d));
  return s.charAt(0).toUpperCase() + s.slice(1);
};
export const formatShort = (d) => fmtShort.format(toUTC(d));
export const formatShortYear = (d) => fmtShortYear.format(toUTC(d));
export const weekdayLetter = (d) => fmtWeekdayLetter.format(toUTC(d)).toUpperCase();
export const weekdayShort = (d) => fmtWeekdayShort.format(toUTC(d)).replace('.', '');

/** "hoje", "amanhã", "ontem" ou dd/mm (com dia da semana se estiver perto). */
export function relativeDay(d, today) {
  const diff = diffDays(today, d);
  if (diff === 0) return 'hoje';
  if (diff === 1) return 'amanhã';
  if (diff === -1) return 'ontem';
  if (diff > 1 && diff < 7) return `${weekdayShort(d)}, ${formatShort(d)}`;
  return formatShort(d);
}

/** Converte "2026-12-07 18:20:00" (UTC do SQLite) para data/hora local de Campo Grande. */
const fmtDateTime = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Campo_Grande', day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit',
});
export function formatSqlDateTime(s) {
  if (!s) return '';
  return fmtDateTime.format(new Date(`${s.replace(' ', 'T')}Z`));
}

export const WEEKDAYS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
