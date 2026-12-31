import { config } from '../config.js';
import { authStore } from './authStore.js';

/**
 * Modo teste (debug) do admin. Fica salvo SÓ neste aparelho e só vale com o admin logado,
 * então o celular dela nunca entra nesse modo.
 *  - offsetMs: diferença entre a data simulada e a real (o relógio continua andando)
 *  - cardMode: 'auto' | 'normal' | 'rest' (força o card da home)
 *  - sandbox:  { added: [treinos de teste], hidden: [ids reais "excluídos" no ensaio] }
 */
const KEY = `${config.STORAGE_PREFIX}debug`;
const SANDBOX_KEY = `${config.STORAGE_PREFIX}debugSandbox`;

const read = (k, fallback) => {
  try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; }
};
const notify = () => window.dispatchEvent(new CustomEvent('debug-changed'));
const settings = () => read(KEY, { enabled: false, offsetMs: 0, cardMode: 'auto' });
const save = (patch) => { localStorage.setItem(KEY, JSON.stringify({ ...settings(), ...patch })); notify(); };

export const debugStore = {
  isActive: () => Boolean(settings().enabled) && authStore.isAdmin(),
  isEnabled: () => Boolean(settings().enabled),
  setEnabled: (enabled) => save({ enabled }),

  timeOffset: () => (debugStore.isActive() ? Number(settings().offsetMs) || 0 : 0),
  isTimeSimulated: () => debugStore.timeOffset() !== 0,
  /** Define a data/hora simulada (Date) — null volta ao horário real. */
  setSimulatedTime: (date) => save({ offsetMs: date ? date.getTime() - Date.now() : 0 }),

  cardMode: () => (debugStore.isActive() ? settings().cardMode || 'auto' : 'auto'),
  setCardMode: (cardMode) => save({ cardMode }),

  sandbox: () => read(SANDBOX_KEY, { added: [], hidden: [] }),
  saveSandbox: (data) => { localStorage.setItem(SANDBOX_KEY, JSON.stringify(data)); },
  clearSandbox: () => { localStorage.removeItem(SANDBOX_KEY); notify(); },

  /** Desliga tudo e apaga o ensaio. */
  reset: () => { localStorage.removeItem(KEY); localStorage.removeItem(SANDBOX_KEY); notify(); },
};
