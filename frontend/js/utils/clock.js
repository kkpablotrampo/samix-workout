import { debugStore } from '../state/debugStore.js';

/**
 * "Agora" do app. Normalmente é o horário real; no modo teste do admin
 * pode ser uma data simulada (para testar a rotação de treinos, virada de mês etc.).
 */
export const now = () => new Date(Date.now() + debugStore.timeOffset());
