import { esc } from '../utils/dom.js';

export const loadingState = (text = 'Carregando...') =>
  `<div class="loading"><div class="spinner"></div>${esc(text)}</div>`;

export const emptyState = (text, action = '') =>
  `<div class="empty card"><p>${esc(text)}</p>${action}</div>`;

export const errorState = (err) =>
  `<div class="empty card"><p>😕 ${esc(err.message || 'Algo deu errado.')}</p>
   <button type="button" class="btn" style="margin-top:12px" onclick="location.reload()">Tentar de novo</button></div>`;
