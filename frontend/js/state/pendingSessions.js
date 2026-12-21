import { config } from '../config.js';

/**
 * Fila de treinos concluídos SEM internet.
 * Ficam guardados no celular e são enviados quando a conexão voltar.
 * Cada item tem um clientId único, então reenviar nunca duplica o treino.
 */
const KEY = `${config.STORAGE_PREFIX}pendingSessions`;

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? [];
  } catch {
    return [];
  }
}

const write = (list) => {
  localStorage.setItem(KEY, JSON.stringify(list));
  window.dispatchEvent(new CustomEvent('pending-changed'));
};

export const pendingSessions = {
  list: read,
  count: () => read().length,
  add: (payload) => write([...read(), { ...payload, queuedAt: new Date().toISOString() }]),
  remove: (clientId) => write(read().filter((p) => p.clientId !== clientId)),
};
