import { authService } from '../services/auth.service.js';
import { backupService } from '../services/backup.service.js';
import { authStore } from '../state/authStore.js';
import { debugStore } from '../state/debugStore.js';
import { toast } from '../components/toast.js';
import { esc } from '../utils/dom.js';

export const NEXT_KEY = 'samix:next';

/** Login da área administrativa (Divisão, Biblioteca, edição, backup e modo teste). */
export async function loginView(app) {
  if (authStore.isAdmin()) {
    app.innerHTML = `
      <section class="card login-card stack">
        <h1 style="font-size:1.3rem">Área do admin</h1>
        <p class="muted">Conectado como <strong>${esc(authStore.getUser())}</strong>.</p>
        <a class="btn btn-primary" href="#/manage">⚙️ Gerenciar divisão</a>
        <a class="btn" href="#/library">🎞️ Biblioteca de execuções</a>
        <a class="btn" href="#/debug">🐞 Modo teste${debugStore.isActive() ? ' <span class="chip">ligado</span>' : ''}</a>
        <button type="button" class="btn" id="backup">💾 Baixar backup</button>
        <button type="button" class="btn" id="logout">Sair</button>
      </section>`;

    app.querySelector('#logout').addEventListener('click', async () => {
      await authService.logout();
      toast('Você saiu da área admin.');
      window.location.hash = '#/';
    });

    app.querySelector('#backup').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        const n = await backupService.download();
        toast(`Backup baixado: ${n.workouts} treinos, ${n.exercises} exercícios, ${n.sessions} registros.`, 'success', 4000);
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        btn.disabled = false;
      }
    });
    return;
  }

  app.innerHTML = `
    <section class="card login-card">
      <form class="stack" novalidate>
        <h1 style="font-size:1.3rem">🔒 Área do admin</h1>
        <p class="muted">Somente quem monta o treino pode editar a divisão.</p>
        <div class="field"><label for="lg-email">E-mail</label>
          <input id="lg-email" name="email" type="email" autocomplete="username" autocapitalize="none" required /></div>
        <div class="field"><label for="lg-pass">Senha</label>
          <input id="lg-pass" name="password" type="password" autocomplete="current-password" required /></div>
        <button type="submit" class="btn btn-primary">Entrar</button>
        <a href="#/" class="btn btn-ghost">Voltar</a>
      </form>
    </section>`;

  const form = app.querySelector('form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    try {
      const fd = new FormData(form);
      const user = await authService.login(fd.get('email'), fd.get('password'));
      toast(`Seja bem-vindo, Senhor!`, 'success');
      const next = sessionStorage.getItem(NEXT_KEY) || '/manage';
      sessionStorage.removeItem(NEXT_KEY);
      window.location.hash = `#${next}`;
    } catch (err) {
      toast(err.message, 'error');
      form.password.value = '';
      form.password.focus();
    } finally {
      btn.disabled = false;
    }
  });
}
