import { now } from './clock.js';

const DAY_LABEL = { dom: 'Dom', seg: 'Seg', ter: 'Ter', qua: 'Qua', qui: 'Qui', sex: 'Sex', sab: 'Sáb' };
export const WEEK_DAYS = Object.keys(DAY_LABEL);
export const dayLabel = (d) => DAY_LABEL[d] ?? d;

export function formatDate(iso) {
  return new Date(iso).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });
}

export function formatDateTime(iso) {
  return new Date(iso).toLocaleString('pt-BR', {
    weekday: 'long', day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit',
  });
}

export function relativeDays(iso) {
  if (!iso) return 'Ainda não feito';
  const a = new Date(iso); a.setHours(0, 0, 0, 0);
  const b = now(); b.setHours(0, 0, 0, 0);
  const diff = Math.round((b - a) / 86400000);
  if (diff === 0) return 'Feito hoje';
  if (diff === 1) return 'Feito ontem';
  return `Feito há ${diff} dias`;
}

/** Descanso planejado (90 → "1min 30s"). */
export function formatRest(sec) {
  if (!sec) return 'sem descanso';
  return sec >= 60 ? `${Math.floor(sec / 60)}min${sec % 60 ? ` ${sec % 60}s` : ''}` : `${sec}s`;
}

/** Cronômetro (92 → "1:32"). */
export function formatClock(sec) {
  if (sec === null || sec === undefined) return '—';
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export const formatKg = (kg) => `${Number(kg || 0).toLocaleString('pt-BR')} kg`;

/** Tamanho de arquivo (1536000 → "1,5 MB"). */
export function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
    : `${Math.round(bytes / 1024)} KB`;
}

/** "10" / "10-12" → "10 reps"; "40s" / "10 cada perna" ficam como estão. */
export function formatReps(reps) {
  const r = String(reps ?? '');
  return /^\d+(\s*-\s*\d+)?$/.test(r) ? `${r} reps` : r;
}

/** Valor inicial do campo de reps da série: "10-12" → "10", "10 cada perna" → "10", "40s" → "40s". */
export function defaultReps(reps) {
  const r = String(reps ?? '').trim();
  const m = r.match(/^(\d+)\s*(s|seg|min)?\b/i);
  if (m && !m[2]) return m[1];
  return r.slice(0, 20);
}

export function todayKey() {
  return WEEK_DAYS[now().getDay()];
}
