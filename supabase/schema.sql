-- =====================================================================
-- Samix Workout — estrutura do banco no Supabase
-- Cole TUDO no Supabase: SQL Editor → New query → Run.
-- Pode ser executado de novo sem perder dados (é idempotente).
--
-- Este arquivo substitui o antigo backend Node:
--   models (validação)        → CHECK constraints das tabelas
--   requireAdmin              → função is_admin() + Row Level Security (RLS)
--   sessionService.finish     → função finish_session()
--   exerciseService.reorder   → função reorder_exercises()
--   storage/media             → bucket "media" do Supabase Storage
-- =====================================================================

-- ---------- Administradores ----------
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- true se quem está chamando é admin (Pablo)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- updated_at automático
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------- Treinos da divisão ----------
create table if not exists public.workouts (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 1 and 60),
  focus      text not null default '' check (char_length(focus) <= 120),
  color      text not null default '#ec4899' check (color ~ '^#[0-9a-fA-F]{6}$'),
  days       text[] not null default '{}'
             check (days <@ array['dom','seg','ter','qua','qui','sex','sab']::text[]),
  position   integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Biblioteca de execuções (GIF / vídeo) ----------
create table if not exists public.media (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 1 and 80),
  tips       text[] not null default '{}' check (cardinality(tips) <= 8),
  path       text not null unique,
  mime       text not null check (mime in ('image/gif','image/png','image/jpeg','image/webp','video/mp4','video/webm')),
  kind       text not null check (kind in ('image','video')),
  size       bigint not null default 0 check (size >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Exercícios ----------
create table if not exists public.exercises (
  id         uuid primary key default gen_random_uuid(),
  workout_id uuid not null references public.workouts (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 80),
  sets       integer not null check (sets between 1 and 20),
  reps       text not null check (char_length(btrim(reps)) between 1 and 20),
  load       numeric(6,1) not null default 0 check (load between 0 and 1000),
  rest       integer not null default 60 check (rest between 0 and 900),
  notes      text not null default '' check (char_length(notes) <= 300),
  media_id   uuid references public.media (id) on delete set null,
  position   integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists exercises_workout_idx on public.exercises (workout_id, position);
create index if not exists exercises_media_idx on public.exercises (media_id);

-- ---------- Histórico (treinos concluídos, com cada série) ----------
create table if not exists public.sessions (
  id                     uuid primary key default gen_random_uuid(),
  client_id              uuid unique,             -- evita duplicar treino enviado offline
  workout_id             uuid references public.workouts (id) on delete set null,
  workout_name           text not null,
  workout_color          text not null default '#ec4899',
  date                   timestamptz not null default now(),
  duration_min           integer check (duration_min between 0 and 600),
  notes                  text not null default '' check (char_length(notes) <= 300),
  total_exercises        integer not null default 0,
  total_sets             integer not null default 0,
  done_sets              integer not null default 0,
  completed_exercise_ids jsonb not null default '[]',
  exercises              jsonb not null default '[]',
  created_at             timestamptz not null default now()
);
create index if not exists sessions_date_idx on public.sessions (date desc);

-- triggers de updated_at
drop trigger if exists workouts_touch on public.workouts;
create trigger workouts_touch before update on public.workouts
  for each row execute function public.touch_updated_at();
drop trigger if exists exercises_touch on public.exercises;
create trigger exercises_touch before update on public.exercises
  for each row execute function public.touch_updated_at();
drop trigger if exists media_touch on public.media;
create trigger media_touch before update on public.media
  for each row execute function public.touch_updated_at();

-- =====================================================================
-- Segurança: Row Level Security
--   • Todo mundo (inclusive sem login) pode LER treinos, exercícios, mídias e histórico.
--   • Só admin pode criar/alterar/excluir treinos, exercícios, mídias e apagar histórico.
--   • Registrar um treino feito: só pela função finish_session (validada no banco).
-- =====================================================================
alter table public.admins    enable row level security;
alter table public.workouts  enable row level security;
alter table public.exercises enable row level security;
alter table public.media     enable row level security;
alter table public.sessions  enable row level security;

-- Permissões base (removemos tudo e devolvemos só o necessário)
revoke all on public.admins, public.workouts, public.exercises, public.media, public.sessions from anon, authenticated;
grant select on public.workouts, public.exercises, public.media, public.sessions to anon, authenticated;
grant insert, update, delete on public.workouts, public.exercises, public.media, public.sessions to authenticated;

-- Leitura pública
drop policy if exists "leitura publica" on public.workouts;
create policy "leitura publica" on public.workouts for select to anon, authenticated using (true);
drop policy if exists "leitura publica" on public.exercises;
create policy "leitura publica" on public.exercises for select to anon, authenticated using (true);
drop policy if exists "leitura publica" on public.media;
create policy "leitura publica" on public.media for select to anon, authenticated using (true);
drop policy if exists "leitura publica" on public.sessions;
create policy "leitura publica" on public.sessions for select to anon, authenticated using (true);

-- Escrita só do admin
drop policy if exists "admin escreve" on public.workouts;
create policy "admin escreve" on public.workouts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin escreve" on public.exercises;
create policy "admin escreve" on public.exercises for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin escreve" on public.media;
create policy "admin escreve" on public.media for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin escreve" on public.sessions;
create policy "admin escreve" on public.sessions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
-- (admins: sem políticas = ninguém acessa pela API; só a função is_admin lê)

-- =====================================================================
-- Funções da API (chamadas pelo app via /rest/v1/rpc/...)
-- =====================================================================

-- Registra um treino concluído, com a "foto" do planejado do dia.
-- Entrada: { clientId?, workoutId, durationMin?, notes?,
--            exercises: [{ exerciseId, sets: [{ load, reps, restSec, completedAt }] }] }
-- NÃO altera as cargas planejadas (só o admin muda o treino).
create or replace function public.finish_session(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_client    uuid;
  v_workout   public.workouts%rowtype;
  v_session   public.sessions%rowtype;
  v_ex        public.exercises%rowtype;
  v_perf      jsonb;
  v_set       jsonb;
  v_sets_out  jsonb;
  v_snapshot  jsonb := '[]'::jsonb;
  v_completed jsonb := '[]'::jsonb;
  v_total     integer := 0;
  v_done      integer := 0;
  v_count     integer;
  v_load      numeric;
  v_reps      text;
  v_rest      integer;
  v_duration  integer;
begin
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'Dados do treino inválidos.';
  end if;

  -- reenvio de um treino que já chegou (fila offline): devolve o que já existe
  v_client := nullif(payload->>'clientId', '')::uuid;
  if v_client is not null then
    select * into v_session from public.sessions where client_id = v_client;
    if found then
      return to_jsonb(v_session);
    end if;
  end if;

  select * into v_workout from public.workouts where id = nullif(payload->>'workoutId', '')::uuid;
  if not found then
    raise exception 'Treino não encontrado.';
  end if;

  if jsonb_typeof(payload->'exercises') is distinct from 'array' then
    raise exception 'Registre ao menos uma série.';
  end if;

  for v_ex in
    select * from public.exercises where workout_id = v_workout.id order by position, created_at
  loop
    v_total := v_total + v_ex.sets;

    select e.value into v_perf
      from jsonb_array_elements(payload->'exercises') as e(value)
     where e.value->>'exerciseId' = v_ex.id::text
     limit 1;

    if v_perf is null
       or jsonb_typeof(v_perf->'sets') is distinct from 'array'
       or jsonb_array_length(v_perf->'sets') = 0 then
      continue;
    end if;

    if jsonb_array_length(v_perf->'sets') > 30 then
      raise exception 'Séries inválidas em "%" (máx. 30).', v_ex.name;
    end if;

    v_sets_out := '[]'::jsonb;
    v_count := 0;
    for v_set in select s.value from jsonb_array_elements(v_perf->'sets') as s(value)
    loop
      v_count := v_count + 1;

      begin
        v_load := coalesce(nullif(v_set->>'load', '')::numeric, 0);
      exception when others then
        raise exception 'Carga inválida em "%".', v_ex.name;
      end;
      if v_load < 0 or v_load > 1000 then
        raise exception 'Carga inválida em "%".', v_ex.name;
      end if;

      v_reps := btrim(coalesce(v_set->>'reps', ''));
      if char_length(v_reps) < 1 or char_length(v_reps) > 20 then
        raise exception 'Repetições inválidas em "%".', v_ex.name;
      end if;

      v_rest := null;
      if jsonb_typeof(v_set->'restSec') = 'number' then
        v_rest := round((v_set->>'restSec')::numeric)::integer;
        if v_rest < 0 or v_rest > 3600 then
          raise exception 'Descanso inválido em "%".', v_ex.name;
        end if;
      end if;

      v_sets_out := v_sets_out || jsonb_build_array(jsonb_build_object(
        'number',      v_count,
        'load',        round(v_load, 1),
        'reps',        v_reps,
        'restSec',     v_rest,
        'completedAt', nullif(v_set->>'completedAt', '')
      ));
    end loop;

    v_done := v_done + v_count;
    if v_count >= v_ex.sets then
      v_completed := v_completed || to_jsonb(v_ex.id::text);
    end if;

    v_snapshot := v_snapshot || jsonb_build_array(jsonb_build_object(
      'exerciseId', v_ex.id,
      'name',       v_ex.name,
      'target',     jsonb_build_object('sets', v_ex.sets, 'reps', v_ex.reps, 'load', v_ex.load, 'rest', v_ex.rest),
      'sets',       v_sets_out
    ));
  end loop;

  if jsonb_array_length(v_snapshot) = 0 then
    raise exception 'Marque ao menos uma série concluída.';
  end if;

  v_duration := null;
  if jsonb_typeof(payload->'durationMin') = 'number' then
    v_duration := round((payload->>'durationMin')::numeric)::integer;
    if v_duration < 0 or v_duration > 600 then
      v_duration := null;
    end if;
  end if;

  insert into public.sessions (
    client_id, workout_id, workout_name, workout_color, date, duration_min, notes,
    total_exercises, total_sets, done_sets, completed_exercise_ids, exercises
  ) values (
    v_client, v_workout.id, v_workout.name, v_workout.color, now(), v_duration,
    left(coalesce(payload->>'notes', ''), 300),
    (select count(*) from public.exercises where workout_id = v_workout.id),
    v_total, v_done, v_completed, v_snapshot
  )
  returning * into v_session;

  return to_jsonb(v_session);
end;
$$;

-- Reordena os exercícios de um treino (só admin)
create or replace function public.reorder_exercises(p_workout_id uuid, p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_current uuid[];
begin
  if not public.is_admin() then
    raise exception 'Acesso restrito ao administrador.' using errcode = '42501';
  end if;

  select coalesce(array_agg(id order by id), '{}') into v_current
    from public.exercises where workout_id = p_workout_id;

  if p_ids is null
     or cardinality(p_ids) <> cardinality(v_current)
     or (select array_agg(x order by x) from unnest(p_ids) as x) is distinct from v_current then
    raise exception 'A lista deve conter todos os exercícios do treino.';
  end if;

  update public.exercises e
     set position = o.pos
    from unnest(p_ids) with ordinality as o(id, pos)
   where e.id = o.id and e.workout_id = p_workout_id;
end;
$$;

revoke all on function public.is_admin() from public;
revoke all on function public.finish_session(jsonb) from public;
revoke all on function public.reorder_exercises(uuid, uuid[]) from public;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.finish_session(jsonb) to anon, authenticated;
grant execute on function public.reorder_exercises(uuid, uuid[]) to authenticated;

-- =====================================================================
-- Storage: bucket público "media" (GIFs/vídeos). Leitura pública; escrita só admin.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 20971520,
        array['image/gif','image/png','image/jpeg','image/webp','video/mp4','video/webm'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "samix media admin select" on storage.objects;
create policy "samix media admin select" on storage.objects for select to authenticated
  using (bucket_id = 'media' and public.is_admin());
drop policy if exists "samix media admin insert" on storage.objects;
create policy "samix media admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.is_admin());
drop policy if exists "samix media admin update" on storage.objects;
create policy "samix media admin update" on storage.objects for update to authenticated
  using (bucket_id = 'media' and public.is_admin()) with check (bucket_id = 'media' and public.is_admin());
drop policy if exists "samix media admin delete" on storage.objects;
create policy "samix media admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.is_admin());
