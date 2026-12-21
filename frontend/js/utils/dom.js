/** Escapa texto para uso seguro em innerHTML. */
export function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Primeira letra do nome do treino ("Treino A" → "A"). */
export function workoutLetter(name = '') {
  const parts = name.trim().split(/\s+/);
  return (parts.length > 1 ? parts.at(-1) : parts[0] || '?').slice(0, 2).toUpperCase();
}
