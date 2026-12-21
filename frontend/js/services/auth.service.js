import { auth, db } from '../core/supabase.js';
import { ApiError } from '../core/errors.js';
import { authStore } from '../state/authStore.js';

/** Autenticação do administrador (Pablo) via Supabase Auth. */
export const authService = {
  async login(email, password) {
    if (!email?.trim() || !password) throw new ApiError('Informe e-mail e senha.', 422);
    await auth.login(email.trim(), password);
    const isAdmin = await db.rpc('is_admin');
    if (!isAdmin) {
      await auth.logout();
      throw new ApiError('Esta conta não tem permissão de administrador.', 403);
    }
    return { name: authStore.getUser() };
  },

  logout: () => auth.logout(),

  /** Confere com o servidor se a sessão salva ainda vale (chamado ao abrir o app). */
  async validate() {
    if (!authStore.isAdmin()) return false;
    try {
      const ok = await db.rpc('is_admin');
      if (!ok) authStore.clear();
      return Boolean(ok);
    } catch (err) {
      if (err.isNetwork) return true; // sem internet: mantém o modo admin localmente
      authStore.clear();
      return false;
    }
  },
};
