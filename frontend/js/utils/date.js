import { now } from './clock.js';

/** Início da semana (segunda-feira 00:00). */
export function startOfWeek(date = now()) {
  const d = new Date(date);
  const diff = (d.getDay() + 6) % 7;
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - diff);
  return d;
}

export function startOfMonth(date = now()) {
  const d = new Date(date);
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
