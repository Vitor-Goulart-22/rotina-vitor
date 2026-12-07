export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'ID inválido.');
  return id;
}

export function cleanText(value, { field, max = 500, required = true } = {}) {
  if (value === undefined || value === null) {
    if (required) throw new HttpError(400, `${field} é obrigatório.`);
    return '';
  }
  if (typeof value !== 'string') throw new HttpError(400, `${field} inválido.`);
  const text = value.trim();
  if (required && !text) throw new HttpError(400, `${field} é obrigatório.`);
  if (text.length > max) throw new HttpError(400, `${field} deve ter no máximo ${max} caracteres.`);
  return text;
}

/** Envolve handlers síncronos/assíncronos e converte exceções em resposta JSON. */
export const wrap = (fn) => (req, res, next) => {
  try {
    const out = fn(req, res, next);
    if (out && typeof out.catch === 'function') out.catch(next);
  } catch (err) {
    next(err);
  }
};
