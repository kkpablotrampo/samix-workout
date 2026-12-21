import { config } from '../config.js';
import { authStore } from '../state/authStore.js';
import { ApiError } from './errors.js';

/**
 * Cliente do Supabase SEM dependências (fetch puro), no lugar do antigo servidor Node.
 *  - db:      tabelas via PostgREST (/rest/v1) e funções (rpc)
 *  - auth:    login do admin (/auth/v1) com renovação automática do token
 *  - storage: GIFs/vídeos da biblioteca (/storage/v1)
 */
const base = () => config.SUPABASE_URL.replace(/\/+$/, '');

// ---------- Tradução dos erros do Supabase/Postgres para mensagens em português ----------
function toApiError(status, data, hadAuth) {
  const code = data?.code ?? data?.error_code;
  let message = data?.message || data?.msg || data?.error_description || data?.error || `Erro ${status}`;

  if (code === '42501' || status === 403) message = 'Acesso restrito ao administrador.';
  else if (code === '23514' || code === '22P02' || code === '22003') message = 'Dados inválidos.';
  else if (code === '23505') message = 'Registro duplicado.';
  else if (code === '23503') message = 'Registro relacionado não encontrado.';
  else if (code === 'PGRST116') message = 'Registro não encontrado.';
  else if (code === 'invalid_credentials' || /invalid login credentials/i.test(message)) message = 'E-mail ou senha incorretos.';
  else if (/rate limit|too many/i.test(message)) message = 'Muitas tentativas. Aguarde alguns minutos.';
  else if (/payload too large|exceeded the maximum allowed size/i.test(message)) message = `Arquivo muito grande (máx. ${config.MAX_UPLOAD_MB} MB).`;
  else if (status === 401) message = hadAuth ? 'Sessão de admin expirada. Entre novamente.' : 'Acesso não autorizado.';

  if (status === 401 && hadAuth) authStore.clear();
  return new ApiError(message, status); // status 0 = sem rede (isNetwork)
}

// ---------- Sessão (token) do admin ----------
let refreshing = null;

async function refreshSession() {
  const session = authStore.getSession();
  if (!session?.refreshToken) throw new ApiError('Sessão expirada.', 401);
  refreshing ??= request('POST', `${base()}/auth/v1/token?grant_type=refresh_token`, {
    body: { refresh_token: session.refreshToken },
    auth: false,
  })
    .then((data) => saveSession(data, session.email))
    .finally(() => (refreshing = null));
  return refreshing;
}

function saveSession(data, fallbackEmail) {
  authStore.set({
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000,
    email: data.user?.email ?? fallbackEmail,
  });
}

async function accessToken() {
  const session = authStore.getSession();
  if (!session) return null;
  if (Date.now() > session.expiresAt - 60_000) {
    try {
      await refreshSession();
    } catch (err) {
      if (err.isNetwork) return session.accessToken; // offline: tenta com o token atual
      authStore.clear();
      return null;
    }
  }
  return authStore.getSession()?.accessToken ?? null;
}

// ---------- HTTP ----------
async function request(method, url, { body, headers = {}, auth = true, raw = false } = {}) {
  const h = { apikey: config.SUPABASE_KEY, ...headers };
  const token = auth ? await accessToken() : null;
  if (token) h.Authorization = `Bearer ${token}`;

  let payload = body;
  if (body !== undefined && !raw) {
    h['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(url, { method, headers: h, body: payload });
  } catch {
    throw new ApiError('Sem conexão com a internet.', 0);
  }

  if (res.status === 204) return null;
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }
  if (!res.ok) throw toApiError(res.status, data, Boolean(token));
  return data;
}

const qs = (params = {}) => new URLSearchParams(params).toString();

export const db = {
  select: (table, params) => request('GET', `${base()}/rest/v1/${table}?${qs(params)}`),

  insert: (table, rows, { upsert = false } = {}) =>
    request('POST', `${base()}/rest/v1/${table}`, {
      body: rows,
      headers: { Prefer: `return=representation${upsert ? ',resolution=merge-duplicates' : ''}` },
    }),

  update: (table, filter, patch) =>
    request('PATCH', `${base()}/rest/v1/${table}?${qs(filter)}`, {
      body: patch,
      headers: { Prefer: 'return=representation' },
    }),

  remove: (table, filter) =>
    request('DELETE', `${base()}/rest/v1/${table}?${qs(filter)}`, {
      headers: { Prefer: 'return=representation' },
    }),

  rpc: (fn, args = {}) => request('POST', `${base()}/rest/v1/rpc/${fn}`, { body: args }),
};

export const auth = {
  async login(email, password) {
    const data = await request('POST', `${base()}/auth/v1/token?grant_type=password`, {
      body: { email, password },
      auth: false,
    });
    saveSession(data, email);
    return data.user;
  },

  async logout() {
    try {
      await request('POST', `${base()}/auth/v1/logout`, {});
    } catch { /* mesmo sem internet, sai localmente */ }
    authStore.clear();
  },

  refresh: refreshSession,
};

export const storage = {
  publicUrl: (path) => `${base()}/storage/v1/object/public/${config.MEDIA_BUCKET}/${path}`,

  upload: (path, blob, contentType) =>
    request('POST', `${base()}/storage/v1/object/${config.MEDIA_BUCKET}/${path}`, {
      body: blob,
      raw: true,
      headers: { 'Content-Type': contentType, 'x-upsert': 'false', 'cache-control': 'max-age=31536000' },
    }),

  remove: (paths) =>
    request('DELETE', `${base()}/storage/v1/object/${config.MEDIA_BUCKET}`, { body: { prefixes: paths } }),
};
