import { openModal } from './modal.js';
import { mediaView } from './mediaView.js';
import { esc } from '../utils/dom.js';

/** Painel que sobe de baixo para cima com o GIF/vídeo da execução e as dicas. */
export function openMediaSheet(exerciseName, media) {
  openModal((el, close) => {
    el.classList.add('media-sheet');
    el.innerHTML = `
      <div class="row between" style="margin-bottom:12px;align-items:flex-start">
        <div style="min-width:0">
          <p class="muted" style="font-size:.8rem">Execução</p>
          <h2 style="margin:0">${esc(exerciseName)}</h2>
        </div>
        <button type="button" class="btn btn-icon btn-ghost" data-close aria-label="Fechar">✕</button>
      </div>
      ${mediaView(media)}
      ${media.tips?.length ? `
        <h3 class="section-title" style="margin-top:16px">Dicas de execução</h3>
        <ul class="tips">${media.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      <button type="button" class="btn btn-primary btn-block" style="margin-top:16px" data-close>Entendi</button>`;
    el.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));
  });
}
