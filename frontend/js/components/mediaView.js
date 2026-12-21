import { esc } from '../utils/dom.js';

/**
 * Renderiza uma execução da biblioteca: GIF/imagem com <img>,
 * vídeo com <video> em loop, mudo e sem controles (se comporta como GIF).
 */
export function mediaView(media, { size = '' } = {}) {
  if (!media) return '';
  const src = esc(media.url);
  const inner = media.kind === 'video'
    ? `<video src="${src}" autoplay loop muted playsinline preload="metadata" aria-label="${esc(media.name)}"></video>`
    : `<img src="${src}" alt="${esc(media.name)}" loading="lazy" decoding="async" />`;
  return `<div class="media-frame ${size}">${inner}</div>`;
}
