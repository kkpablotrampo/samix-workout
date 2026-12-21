import { openModal } from './modal.js';
import { showFieldErrors } from './forms.js';
import { toast } from './toast.js';

/**
 * Modal com formulário: renderiza, lê os dados, chama onSubmit
 * e mostra erros de validação nos campos.
 * `onMount(form)` (opcional) roda depois de montar (ex.: pré-visualização).
 */
export function openFormModal({ html, read, onSubmit, successMessage, onMount }) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (value) => { if (!settled) { settled = true; resolve(value); } };
    openModal((el, close) => {
      el.innerHTML = html;
      const form = el.querySelector('form');
      const submitBtn = form.querySelector('[type="submit"]');
      form.querySelector('[data-cancel]').addEventListener('click', () => { close(); });
      onMount?.(form);

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        submitBtn.disabled = true;
        try {
          const result = await onSubmit(read(form));
          done(result ?? true);
          close();
          if (successMessage) toast(successMessage, 'success');
        } catch (err) {
          showFieldErrors(form, err.details);
          toast(err.message, 'error');
        } finally {
          submitBtn.disabled = false;
        }
      });
    }, { onClose: () => done(null) }); // Esc / tocar fora / voltar = cancelado
  });
}
