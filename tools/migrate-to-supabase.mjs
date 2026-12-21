/**
 * Migra os dados da versão local (v1.x: backend/src/database/db.json + backend/storage/media)
 * para o Supabase, mantendo os mesmos ids. Pode rodar mais de uma vez (faz "upsert").
 *
 * Uso (PowerShell, na pasta do projeto):
 *   node tools/migrate-to-supabase.mjs --db "C:\caminho\backend\src\database\db.json" `
 *        --media "C:\caminho\backend\storage\media" --email seu@email.com --password SUA_SENHA
 *
 * A URL e a chave pública são lidas de frontend/js/config.js.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, cur, i, all) => (cur.startsWith('--') ? [...acc, [cur.slice(2), all[i + 1]]] : acc), []),
);
for (const k of ['db', 'email', 'password']) {
  if (!args[k]) {
    console.error(`Faltou --${k}. Veja o uso no topo do arquivo.`);
    process.exit(1);
  }
}

const here = path.dirname(fileURLToPath(import.meta.url));
const configSrc = await fs.readFile(path.join(here, '../frontend/js/config.js'), 'utf8');
const URL_ = configSrc.match(/SUPABASE_URL:\s*'([^']+)'/)?.[1]?.replace(/\/+$/, '');
const KEY = configSrc.match(/SUPABASE_KEY:\s*'([^']+)'/)?.[1];
if (!URL_ || !KEY || KEY.startsWith('COLE_AQUI')) {
  console.error('Preencha SUPABASE_URL e SUPABASE_KEY em frontend/js/config.js antes de migrar.');
  process.exit(1);
}

let token = null;
async function call(method, url, { body, headers = {}, raw = false } = {}) {
  const h = { apikey: KEY, ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  if (body !== undefined && !raw) h['Content-Type'] = 'application/json';
  const res = await fetch(url, { method, headers: h, body: raw ? body : body !== undefined ? JSON.stringify(body) : undefined });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} → ${res.status}: ${text}`);
  return text ? JSON.parse(text) : null;
}
const upsert = (table, rows) =>
  rows.length
    ? call('POST', `${URL_}/rest/v1/${table}`, { body: rows, headers: { Prefer: 'return=minimal,resolution=merge-duplicates' } })
    : null;

// 1) login do admin
const login = await call('POST', `${URL_}/auth/v1/token?grant_type=password`, { body: { email: args.email, password: args.password } });
token = login.access_token;
const isAdmin = await call('POST', `${URL_}/rest/v1/rpc/is_admin`, { body: {} });
if (!isAdmin) {
  console.error('Login ok, mas esta conta NÃO está na tabela admins. Rode supabase/admin.sql primeiro.');
  process.exit(1);
}
console.log('✅ Login de admin ok.');

const data = JSON.parse(await fs.readFile(args.db, 'utf8'));
const workouts = data.workouts ?? [];
const exercises = data.exercises ?? [];
const media = data.media ?? [];
const sessions = data.sessions ?? [];

// 2) arquivos da biblioteca
let uploaded = 0;
for (const m of media) {
  if (!args.media) break;
  try {
    const buf = await fs.readFile(path.join(args.media, m.file));
    try {
      await call('POST', `${URL_}/storage/v1/object/media/${m.file}`, {
        body: buf, raw: true, headers: { 'Content-Type': m.mime, 'x-upsert': 'true', 'cache-control': 'max-age=31536000' },
      });
    } catch (err) {
      if (!/already exists|Duplicate/i.test(err.message)) throw err;
    }
    uploaded++;
  } catch (err) {
    console.warn(`⚠️  Arquivo de "${m.name}" não enviado: ${err.message}`);
  }
}
console.log(`🎞️  ${uploaded}/${media.length} arquivos enviados ao Storage.`);

// 3) tabelas (mesmos ids)
await upsert('media', media.map((m) => ({
  id: m.id, name: m.name, tips: m.tips ?? [], path: m.file, mime: m.mime, kind: m.kind, size: m.size ?? 0,
  created_at: m.createdAt,
})));
await upsert('workouts', workouts.map((w) => ({
  id: w.id, name: w.name, focus: w.focus ?? '', color: w.color ?? '#ec4899', days: w.days ?? [],
  position: w.order ?? 0, created_at: w.createdAt,
})));
await upsert('exercises', exercises.map((e) => ({
  id: e.id, workout_id: e.workoutId, name: e.name, sets: e.sets, reps: String(e.reps), load: e.load ?? 0,
  rest: e.rest ?? 60, notes: e.notes ?? '', media_id: e.mediaId ?? null, position: e.order ?? 0, created_at: e.createdAt,
})));
await upsert('sessions', sessions.map((s) => ({
  id: s.id, workout_id: workouts.some((w) => w.id === s.workoutId) ? s.workoutId : null,
  workout_name: s.workoutName, workout_color: s.workoutColor ?? '#ec4899', date: s.date,
  duration_min: s.durationMin ?? null, notes: s.notes ?? '', total_exercises: s.totalExercises ?? 0,
  total_sets: s.totalSets ?? 0, done_sets: s.doneSets ?? 0,
  completed_exercise_ids: s.completedExerciseIds ?? [], exercises: s.exercises ?? [], created_at: s.createdAt ?? s.date,
})));

console.log(`✅ Migrado: ${workouts.length} treinos, ${exercises.length} exercícios, ${media.length} execuções, ${sessions.length} registros de histórico.`);
