// Todas as datas de calendário do app são strings "YYYY-MM-DD" no fuso do usuário.
// Nunca usamos toISOString() para descobrir "hoje", pois isso daria a data em UTC.

export const APP_TZ = process.env.APP_TZ || 'America/Campo_Grande';

const dateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Data de hoje (ou do instante informado) no fuso do app, formato YYYY-MM-DD. */
export function today(now = new Date()) {
  return dateFormatter.format(now);
}

export function isValidDate(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

// Aritmética puramente de calendário: a string vira um "dia" em UTC só para somar dias,
// e volta a ser string. Como não há horário envolvido, não existe erro de fuso aqui.
function toUTC(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUTC(dt) {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(dateStr, days) {
  const dt = toUTC(dateStr);
  dt.setUTCDate(dt.getUTCDate() + days);
  return fromUTC(dt);
}

/** Diferença em dias inteiros: b - a. */
export function diffDays(a, b) {
  return Math.round((toUTC(b) - toUTC(a)) / 86400000);
}

/** 0 = domingo ... 6 = sábado */
export function weekday(dateStr) {
  return toUTC(dateStr).getUTCDay();
}

export function daysInMonth(year, month1to12) {
  return new Date(Date.UTC(year, month1to12, 0)).getUTCDate();
}

export function maxDate(a, b) {
  return a > b ? a : b;
}

/** Lista as datas de `start` até `end`, inclusive. */
export function dateRange(start, end) {
  const out = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}
