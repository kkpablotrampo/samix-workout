import { mediaService } from '../services/media.service.js';
import { openFormModal } from '../components/formModal.js';
import { confirmDialog } from '../components/modal.js';
import { toast } from '../components/toast.js';
import { mediaView } from '../components/mediaView.js';
import { mediaForm, readMediaForm } from '../components/forms.js';
import { loadingState, emptyState, errorState } from '../components/states.js';
import { config } from '../config.js';
import { esc } from '../utils/dom.js';
import { formatBytes } from '../utils/format.js';

const ACCEPT = 'image/gif,image/png,image/jpeg,image/webp,video/mp4,video/webm';

/** Nome sugerido a partir do arquivo: "elevacao-pelvica.gif" → "elevacao pelvica". */
const nameFromFile = (file) => file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim().slice(0, 80);

/**
 * Biblioteca de execuções (somente admin):
 * enviar GIFs/vídeos, editar nome e dicas, excluir.
 * Os arquivos ficam no Supabase Storage — quem usa o app não baixa nada.
 */
export async function libraryView(app) {
  app.innerHTML = loadingState('Carregando biblioteca...');
  let items = [];

  async function load() {
    try {
      items = await mediaService.list();
      render();
    } catch (err) {
      app.innerHTML = errorState(err);
    }
  }

  function render() {
    app.innerHTML = `
      <section class="view-header">
        <h1>🎞️ Biblioteca de execuções</h1>
        <p class="muted">Envie GIFs ou vídeos curtos e vincule aos exercícios em <a href="#/manage" style="text-decoration:underline">Divisão</a>.</p>
      </section>

      <form class="card stack" id="upload-form" novalidate>
        <h2 style="font-size:1.05rem;margin:0">Adicionar execução</h2>
        <div class="field"><label for="up-file">Arquivo (GIF, MP4, WebM, PNG, JPG, WebP — até ${config.MAX_UPLOAD_MB} MB)</label>
          <input id="up-file" name="file" type="file" accept="${ACCEPT}" required /></div>
        <div data-up-preview></div>
        <div class="field"><label for="up-name">Nome</label>
          <input id="up-name" name="name" maxlength="80" placeholder="Ex.: Elevação pélvica na máquina" required /></div>
        <div class="field"><label for="up-tips">Dicas (uma por linha, opcional)</label>
          <textarea id="up-tips" name="tips" rows="3" maxlength="1400" placeholder="Ex.: Queixo no peito&#10;Segure 2s no topo"></textarea></div>
        <button type="submit" class="btn btn-primary">⬆️ Enviar para a biblioteca</button>
      </form>

      <h2 class="section-title">Na biblioteca (${items.length})</h2>
      ${items.length
        ? `<section class="library-grid" id="library-grid">
            ${items.map((m) => `
              <article class="card library-item" data-id="${esc(m.id)}">
                ${mediaView(m)}
                <strong>${esc(m.name)}</strong>
                <span class="muted" style="font-size:.78rem">${formatBytes(m.size)} • ${m.usedBy ? `usado em ${m.usedBy} exercício(s)` : 'não vinculado'}</span>
                <div class="row">
                  <button type="button" class="btn btn-sm" data-act="edit">✏️ Editar</button>
                  <button type="button" class="btn btn-sm btn-danger" data-act="delete" aria-label="Excluir">🗑️</button>
                </div>
              </article>`).join('')}
          </section>`
        : emptyState('Nenhuma execução ainda. Envie o primeiro GIF acima 👆')}`;

    bindUpload();
    app.querySelector('#library-grid')?.addEventListener('click', onGridClick);
  }

  function bindUpload() {
    const form = app.querySelector('#upload-form');
    const fileInput = form.querySelector('#up-file');
    const nameInput = form.querySelector('#up-name');
    const preview = form.querySelector('[data-up-preview]');
    let objectUrl = null;

    fileInput.addEventListener('change', () => {
      const file = fileInput.files[0];
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      preview.innerHTML = '';
      if (!file) return;
      if (!nameInput.value.trim()) nameInput.value = nameFromFile(file);
      objectUrl = URL.createObjectURL(file);
      preview.innerHTML = mediaView(
        { url: objectUrl, name: file.name, kind: file.type.startsWith('video') ? 'video' : 'image' },
        { size: 'sm' },
      );
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const file = fileInput.files[0];
      const name = nameInput.value.trim();
      if (!file) return toast('Escolha um arquivo.', 'error');
      if (!name) return toast('Dê um nome para a execução.', 'error');

      const btn = form.querySelector('[type="submit"]');
      btn.disabled = true;
      btn.textContent = 'Enviando...';
      try {
        await mediaService.upload(file, { name, tips: form.tips.value });
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        toast('Execução adicionada à biblioteca!', 'success');
        await load();
      } catch (err) {
        toast(err.details?.file || err.details?.name || err.message, 'error');
        btn.disabled = false;
        btn.textContent = '⬆️ Enviar para a biblioteca';
      }
    });
  }

  async function onGridClick(e) {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const item = items.find((m) => m.id === btn.closest('[data-id]').dataset.id);

    try {
      if (btn.dataset.act === 'edit') {
        const updated = await openFormModal({
          html: mediaForm(item),
          read: readMediaForm,
          onSubmit: (data) => mediaService.update(item.id, data),
          successMessage: 'Execução atualizada!',
        });
        if (updated) await load();
      }

      if (btn.dataset.act === 'delete') {
        const msg = item.usedBy
          ? `"${item.name}" está vinculado a ${item.usedBy} exercício(s), que ficarão sem execução. Excluir?`
          : `Excluir "${item.name}" da biblioteca?`;
        if (!(await confirmDialog(msg, { confirmText: 'Excluir', danger: true }))) return;
        await mediaService.remove(item.id);
        toast('Execução excluída.');
        await load();
      }
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  await load();
}
