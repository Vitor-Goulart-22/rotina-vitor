import crypto from 'node:crypto';

const COOKIE_NAME = 'rv_session';
const SESSION_DAYS = Number(process.env.SESSION_DAYS || 30);
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;

// Força bruta: após MAX_FAILS tentativas erradas na janela, o IP fica bloqueado por LOCK_MS.
const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;
const attempts = new Map(); // ip -> { fails, first, lockedUntil }

function config() {
  const user = process.env.APP_USER;
  const password = process.env.APP_PASSWORD;
  const secret = process.env.SESSION_SECRET;
  if (!user || !password || !secret) {
    throw new Error('Defina APP_USER, APP_PASSWORD e SESSION_SECRET no .env');
  }
  if (secret.length < 32) {
    throw new Error('SESSION_SECRET deve ter pelo menos 32 caracteres');
  }
  return { user, password, secret };
}

export function assertAuthConfig() {
  config();
}

function sign(payload, secret) {
  return crypto.createHmac('sha256', secret).update(payload).digest('base64url');
}

function safeEqual(a, b) {
  // Compara por hash para ter tempo constante mesmo com tamanhos diferentes.
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function createToken(user) {
  const { secret } = config();
  const payload = Buffer.from(JSON.stringify({ u: user, exp: Date.now() + SESSION_MS })).toString('base64url');
  return `${payload}.${sign(payload, secret)}`;
}

function readToken(token) {
  if (!token || typeof token !== 'string') return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const { secret, user } = config();
  if (!safeEqual(sig, sign(payload, secret))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof data.exp !== 'number' || data.exp < Date.now()) return null;
    if (data.u !== user) return null; // trocar APP_USER invalida sessões antigas
    return data;
  } catch {
    return null;
  }
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

function cookieOptions(req) {
  // Com "trust proxy", req.secure é true quando o proxy externo envia X-Forwarded-Proto: https.
  const mode = (process.env.COOKIE_SECURE || 'auto').toLowerCase();
  const secure = mode === 'true' ? true : mode === 'false' ? false : req.secure;
  return { httpOnly: true, secure, sameSite: 'lax', path: '/' };
}

function clientIp(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function isLocked(ip) {
  const entry = attempts.get(ip);
  if (!entry) return 0;
  const now = Date.now();
  if (entry.lockedUntil && entry.lockedUntil > now) return entry.lockedUntil - now;
  if (entry.lockedUntil && entry.lockedUntil <= now) attempts.delete(ip);
  else if (now - entry.first > WINDOW_MS) attempts.delete(ip);
  return 0;
}

function registerFail(ip) {
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || now - entry.first > WINDOW_MS) {
    attempts.set(ip, { fails: 1, first: now, lockedUntil: 0 });
    return;
  }
  entry.fails += 1;
  if (entry.fails >= MAX_FAILS) entry.lockedUntil = now + LOCK_MS;
}

// Limpeza periódica para o Map não crescer indefinidamente.
setInterval(() => {
  const now = Date.now();
  for (const [ip, e] of attempts) {
    if ((e.lockedUntil && e.lockedUntil < now) || (!e.lockedUntil && now - e.first > WINDOW_MS)) {
      attempts.delete(ip);
    }
  }
}, 60 * 1000).unref();

export function loginHandler(req, res) {
  const ip = clientIp(req);
  const lockedMs = isLocked(ip);
  if (lockedMs > 0) {
    const minutes = Math.ceil(lockedMs / 60000);
    res.set('Retry-After', String(Math.ceil(lockedMs / 1000)));
    return res.status(429).json({ error: `Muitas tentativas. Tente novamente em ${minutes} min.` });
  }

  const { username, password } = req.body || {};
  const cfg = config();
  const okUser = safeEqual(username ?? '', cfg.user);
  const okPass = safeEqual(password ?? '', cfg.password);

  if (!okUser || !okPass) {
    registerFail(ip);
    // Pequeno atraso para encarecer tentativas automatizadas.
    return setTimeout(() => res.status(401).json({ error: 'Usuário ou senha inválidos.' }), 600);
  }

  attempts.delete(ip);
  res.cookie(COOKIE_NAME, createToken(cfg.user), { ...cookieOptions(req), maxAge: SESSION_MS });
  return res.json({ ok: true, user: cfg.user });
}

export function logoutHandler(req, res) {
  res.clearCookie(COOKIE_NAME, cookieOptions(req));
  res.json({ ok: true });
}

export function sessionHandler(req, res) {
  const data = readToken(parseCookies(req.headers.cookie)[COOKIE_NAME]);
  if (!data) return res.status(401).json({ authenticated: false });
  return res.json({ authenticated: true, user: data.u });
}

export function requireAuth(req, res, next) {
  const data = readToken(parseCookies(req.headers.cookie)[COOKIE_NAME]);
  if (!data) return res.status(401).json({ error: 'Não autenticado.' });
  req.user = data.u;
  return next();
}
