import { config } from '../config.js';

/**
 * Guarda a sessão do administrador no aparelho (tokens do Supabase Auth).
 * Avisa a interface (evento "auth-changed") quando loga/desloga.
 */
const KEY = `${config.STORAGE_PREFIX}adminSession`;

const notify = () => window.dispatchEvent(new CustomEvent('auth-changed'));

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export const authStore = {
  getSession: read,
  getUser: () => read()?.email ?? '',
  isAdmin: () => Boolean(read()?.accessToken),

  set(session) {
    const had = Boolean(read());
    localStorage.setItem(KEY, JSON.stringify(session));
    if (!had) notify();
  },

  clear() {
    const had = localStorage.getItem(KEY);
    localStorage.removeItem(KEY);
    if (had) notify();
  },
};
