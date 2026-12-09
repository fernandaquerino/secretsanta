-- =====================================================================
-- QUERINOEL — funções transacionais, travas de integridade e storage
-- =====================================================================

-- ---------------------------------------------------------------------
-- Travas: depois do sorteio, a modalidade fica congelada.
--   Para desbloquear, o admin precisa cancelar o sorteio (cancel_draw).
--   Exclusão de evento usa um bypass explícito e local à transação.
-- ---------------------------------------------------------------------
create or replace function public.lock_bypass_enabled()
returns boolean
language sql
stable
as $$
  select coalesce(current_setting('querinoel.allow_locked_changes', true), '') = 'on';
$$;

create or replace function public.guard_category_membership()
returns trigger
language plpgsql
as $$
declare
  v_category uuid := coalesce(new.category_id, old.category_id);
begin
  if public.lock_bypass_enabled() then
    return coalesce(new, old);
  end if;
  if exists (select 1 from public.draws d where d.category_id = v_category and d.status = 'current') then
    raise exception 'CATEGORY_LOCKED' using errcode = 'P0001',
      hint = 'Cancele o sorteio desta modalidade antes de alterar participantes.';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger category_participants_guard
  before insert or update or delete on public.category_participants
  for each row execute function public.guard_category_membership();

create or replace function public.guard_restrictions()
returns trigger
language plpgsql
as $$
declare
  v_event    uuid := coalesce(new.event_id, old.event_id);
  v_category uuid;
begin
  if public.lock_bypass_enabled() then
    return coalesce(new, old);
  end if;
  foreach v_category in array array[old.category_id, new.category_id]
  loop
    if v_category is not null then
      if exists (select 1 from public.draws d where d.category_id = v_category and d.status = 'current') then
        raise exception 'CATEGORY_LOCKED' using errcode = 'P0001';
      end if;
    end if;
  end loop;
  -- restrição global (category_id null) afeta todas as modalidades do evento
  if (tg_op <> 'INSERT' and old.category_id is null) or (tg_op <> 'DELETE' and new.category_id is null) then
    if exists (select 1 from public.draws d where d.event_id = v_event and d.status = 'current') then
      raise exception 'CATEGORY_LOCKED' using errcode = 'P0001';
    end if;
  end if;
  return coalesce(new, old);
end;
$$;

create trigger draw_restrictions_guard
  before insert or update or delete on public.draw_restrictions
  for each row execute function public.guard_restrictions();

-- trocar a regra de pares recíprocos também compromete o sorteio
create or replace function public.guard_category_rules()
returns trigger
language plpgsql
as $$
begin
  if public.lock_bypass_enabled() then
    return new;
  end if;
  if new.forbid_reciprocal is distinct from old.forbid_reciprocal
     and exists (select 1 from public.draws d where d.category_id = new.id and d.status = 'current') then
    raise exception 'CATEGORY_LOCKED' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger draw_categories_guard
  before update on public.draw_categories
  for each row execute function public.guard_category_rules();

create or replace function public.guard_event_rules()
returns trigger
language plpgsql
as $$
begin
  if public.lock_bypass_enabled() then
    return new;
  end if;
  if new.forbid_repeat_across_categories is distinct from old.forbid_repeat_across_categories
     and exists (select 1 from public.draws d where d.event_id = new.id and d.status = 'current') then
    raise exception 'CATEGORY_LOCKED' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger events_guard
  before update on public.events
  for each row execute function public.guard_event_rules();

-- ---------------------------------------------------------------------
-- perform_draw: persiste um sorteio calculado no servidor, atomicamente.
--
--   * Serializa por modalidade (SELECT ... FOR UPDATE).
--   * Otimista: p_expected_draw_id deve ser o sorteio "current" visto
--     pelo admin (null se nunca sorteou). Clique duplo / duas abas =>
--     DRAW_CONFLICT em vez de dois sorteios.
--   * Se alguém já revelou e p_allow_revealed = false => ALREADY_REVEALED.
--   * Revalida tudo no banco (defesa em profundidade): conjunto de
--     participantes, auto-sorteio, restrições, recíprocos e repetição
--     entre modalidades.
-- ---------------------------------------------------------------------
create or replace function public.perform_draw(
  p_category_id      uuid,
  p_assignments      jsonb,
  p_expected_draw_id uuid,
  p_allow_revealed   boolean,
  p_actor            uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cat       public.draw_categories%rowtype;
  v_event     public.events%rowtype;
  v_current   public.draws%rowtype;
  v_revealed  int := 0;
  v_members   int;
  v_rows      int;
  v_draw_id   uuid;
  v_version   int := 1;
begin
  select * into v_cat from public.draw_categories where id = p_category_id for update;
  if not found then
    raise exception 'CATEGORY_NOT_FOUND' using errcode = 'P0001';
  end if;
  select * into v_event from public.events where id = v_cat.event_id;

  select * into v_current from public.draws
   where category_id = p_category_id and status = 'current'
   for update;

  if v_current.id is distinct from p_expected_draw_id then
    raise exception 'DRAW_CONFLICT' using errcode = 'P0001';
  end if;

  if v_current.id is not null then
    select count(*) into v_revealed from public.draw_assignments
     where draw_id = v_current.id and revealed_at is not null;
    if v_revealed > 0 and not coalesce(p_allow_revealed, false) then
      raise exception 'ALREADY_REVEALED' using errcode = 'P0001';
    end if;
    v_version := v_current.version + 1;
  end if;

  -- carrega as atribuições propostas
  drop table if exists _proposed;
  create temporary table _proposed (giver_id uuid not null, receiver_id uuid not null) on commit drop;
  insert into _proposed (giver_id, receiver_id)
  select (x->>'giver_id')::uuid, (x->>'receiver_id')::uuid
    from jsonb_array_elements(p_assignments) as x;

  select count(*) into v_members from public.category_participants where category_id = p_category_id;
  select count(*) into v_rows from _proposed;

  if v_members < 2 then
    raise exception 'NOT_ENOUGH_PARTICIPANTS' using errcode = 'P0001';
  end if;
  if v_rows <> v_members
     or (select count(distinct giver_id) from _proposed) <> v_members
     or (select count(distinct receiver_id) from _proposed) <> v_members
     or exists (select 1 from _proposed p where not exists (
          select 1 from public.category_participants cp where cp.category_id = p_category_id and cp.participant_id = p.giver_id))
     or exists (select 1 from _proposed p where not exists (
          select 1 from public.category_participants cp where cp.category_id = p_category_id and cp.participant_id = p.receiver_id)) then
    raise exception 'INVALID_ASSIGNMENT_SET' using errcode = 'P0001';
  end if;

  if exists (select 1 from _proposed where giver_id = receiver_id) then
    raise exception 'SELF_ASSIGNMENT' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from _proposed p
      join public.draw_restrictions r
        on r.event_id = v_cat.event_id
       and (r.category_id is null or r.category_id = p_category_id)
       and ((r.giver_id = p.giver_id and r.receiver_id = p.receiver_id)
         or (r.bidirectional and r.giver_id = p.receiver_id and r.receiver_id = p.giver_id))
  ) then
    raise exception 'RESTRICTION_VIOLATION' using errcode = 'P0001';
  end if;

  if v_cat.forbid_reciprocal and exists (
    select 1 from _proposed a join _proposed b on a.giver_id = b.receiver_id and a.receiver_id = b.giver_id
  ) then
    raise exception 'RECIPROCAL_VIOLATION' using errcode = 'P0001';
  end if;

  if v_event.forbid_repeat_across_categories and exists (
    select 1 from _proposed p
      join public.draw_assignments a on a.giver_id = p.giver_id and a.receiver_id = p.receiver_id
      join public.draws d on d.id = a.draw_id
     where d.status = 'current' and d.event_id = v_cat.event_id and d.category_id <> p_category_id
  ) then
    raise exception 'CROSS_CATEGORY_REPEAT' using errcode = 'P0001';
  end if;

  -- substitui o sorteio anterior
  if v_current.id is not null then
    update public.draws set status = 'superseded', closed_at = now() where id = v_current.id;
    delete from public.draw_assignments where draw_id = v_current.id;
  end if;

  insert into public.draws (event_id, category_id, status, version, participant_count, created_by)
  values (v_cat.event_id, p_category_id, 'current', v_version, v_members, p_actor)
  returning id into v_draw_id;

  insert into public.draw_assignments (draw_id, category_id, giver_id, receiver_id)
  select v_draw_id, p_category_id, giver_id, receiver_id from _proposed;

  return jsonb_build_object('draw_id', v_draw_id, 'version', v_version, 'participants', v_members);
end;
$$;

-- ---------------------------------------------------------------------
-- cancel_draw: desfaz o sorteio (libera edição da modalidade)
-- ---------------------------------------------------------------------
create or replace function public.cancel_draw(
  p_category_id      uuid,
  p_expected_draw_id uuid,
  p_allow_revealed   boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_current  public.draws%rowtype;
  v_revealed int;
begin
  perform 1 from public.draw_categories where id = p_category_id for update;
  if not found then
    raise exception 'CATEGORY_NOT_FOUND' using errcode = 'P0001';
  end if;
  select * into v_current from public.draws where category_id = p_category_id and status = 'current' for update;
  if v_current.id is null or v_current.id is distinct from p_expected_draw_id then
    raise exception 'DRAW_CONFLICT' using errcode = 'P0001';
  end if;
  select count(*) into v_revealed from public.draw_assignments where draw_id = v_current.id and revealed_at is not null;
  if v_revealed > 0 and not coalesce(p_allow_revealed, false) then
    raise exception 'ALREADY_REVEALED' using errcode = 'P0001';
  end if;
  update public.draws set status = 'cancelled', closed_at = now() where id = v_current.id;
  delete from public.draw_assignments where draw_id = v_current.id;
end;
$$;

-- ---------------------------------------------------------------------
-- reveal_assignment: o ÚNICO caminho para um participante ver quem tirou.
--   Recebe o participante autenticado (pelo servidor) e a modalidade.
--   Grava revealed_at apenas na primeira vez.
-- ---------------------------------------------------------------------
create or replace function public.reveal_assignment(
  p_participant_id uuid,
  p_category_id    uuid
)
returns table (receiver_id uuid, revealed_at timestamptz, first_time boolean)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_assignment public.draw_assignments%rowtype;
begin
  select a.* into v_assignment
    from public.draw_assignments a
    join public.draws d on d.id = a.draw_id and d.status = 'current'
   where a.giver_id = p_participant_id and a.category_id = p_category_id
   for update of a;

  if not found then
    raise exception 'NO_ASSIGNMENT' using errcode = 'P0001';
  end if;

  if v_assignment.revealed_at is null then
    update public.draw_assignments set revealed_at = now()
     where id = v_assignment.id
     returning draw_assignments.revealed_at into v_assignment.revealed_at;
    return query select v_assignment.receiver_id, v_assignment.revealed_at, true;
  else
    return query select v_assignment.receiver_id, v_assignment.revealed_at, false;
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- rotate_access_token: revoga o link ativo e grava um novo, atomicamente
-- ---------------------------------------------------------------------
create or replace function public.rotate_access_token(
  p_participant_id uuid,
  p_token_hash     text,
  p_ciphertext     text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare v_id uuid;
begin
  perform 1 from public.participants where id = p_participant_id for update;
  if not found then
    raise exception 'PARTICIPANT_NOT_FOUND' using errcode = 'P0001';
  end if;
  update public.participant_access_tokens
     set revoked_at = now()
   where participant_id = p_participant_id and revoked_at is null;
  insert into public.participant_access_tokens (participant_id, token_hash, token_ciphertext)
  values (p_participant_id, p_token_hash, p_ciphertext)
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
-- rate_limit_hit: janela fixa. Retorna true se a requisição é permitida.
-- ---------------------------------------------------------------------
create or replace function public.rate_limit_hit(
  p_key            text,
  p_limit          int,
  p_window_seconds int
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare v_hits int;
begin
  insert into public.rate_limits as rl (key, window_start, hits)
  values (p_key, now(), 1)
  on conflict (key) do update
     set hits = case when rl.window_start < now() - make_interval(secs => p_window_seconds) then 1 else rl.hits + 1 end,
         window_start = case when rl.window_start < now() - make_interval(secs => p_window_seconds) then now() else rl.window_start end
  returning hits into v_hits;

  -- faxina ocasional
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;

  return v_hits <= p_limit;
end;
$$;

-- ---------------------------------------------------------------------
-- activate_event: só uma edição ativa por vez
-- ---------------------------------------------------------------------
create or replace function public.activate_event(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform 1 from public.events where id = p_event_id;
  if not found then
    raise exception 'EVENT_NOT_FOUND' using errcode = 'P0001';
  end if;
  update public.events set is_active = false where is_active and id <> p_event_id;
  update public.events set is_active = true where id = p_event_id;
end;
$$;

-- ---------------------------------------------------------------------
-- delete_event: apaga uma edição inteira (inclusive sorteios)
-- ---------------------------------------------------------------------
create or replace function public.delete_event(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform set_config('querinoel.allow_locked_changes', 'on', true);
  delete from public.draw_assignments where category_id in (select id from public.draw_categories where event_id = p_event_id);
  delete from public.events where id = p_event_id;
  perform set_config('querinoel.allow_locked_changes', '', true);
end;
$$;

-- ---------------------------------------------------------------------
-- event_stats: indicadores do painel — SEM nomes de sorteados.
-- ---------------------------------------------------------------------
create or replace function public.event_stats(p_event_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'participants',      (select count(*) from public.participants where event_id = p_event_id),
    'invitesSent',       (select count(*) from public.invitations where event_id = p_event_id and status = 'sent'),
    'assignments',       (select count(*) from public.draw_assignments a join public.draws d on d.id = a.draw_id
                            where d.event_id = p_event_id and d.status = 'current'),
    'revealed',          (select count(*) from public.draw_assignments a join public.draws d on d.id = a.draw_id
                            where d.event_id = p_event_id and d.status = 'current' and a.revealed_at is not null),
    'wishlistsFilled',   (select count(*) from public.participants p where p.event_id = p_event_id
                            and exists (select 1 from public.wishlist_items w where w.participant_id = p.id)),
    'attendanceYes',     (select count(*) from public.event_attendance where event_id = p_event_id and status = 'yes'),
    'attendanceNo',      (select count(*) from public.event_attendance where event_id = p_event_id and status = 'no'),
    'attendanceMaybe',   (select count(*) from public.event_attendance where event_id = p_event_id and status = 'maybe'),
    'companions',        (select coalesce(sum(companions), 0) from public.event_attendance where event_id = p_event_id and status = 'yes'),
    'restrictions',      (select count(*) from public.draw_restrictions where event_id = p_event_id),
    'categories',        (select count(*) from public.draw_categories where event_id = p_event_id),
    'categoriesDrawn',   (select count(*) from public.draws where event_id = p_event_id and status = 'current')
  );
$$;

-- ---------------------------------------------------------------------
-- category_overview: status de cada modalidade, sem expor pares.
-- ---------------------------------------------------------------------
create or replace function public.category_overview(p_event_id uuid)
returns table (
  category_id     uuid,
  members         int,
  restrictions    int,
  draw_id         uuid,
  draw_version    int,
  drawn_at        timestamptz,
  revealed        int
)
language sql
stable
security definer
set search_path = public
as $$
  select c.id,
         (select count(*)::int from public.category_participants cp where cp.category_id = c.id),
         (select count(*)::int from public.draw_restrictions r where r.category_id = c.id or (r.category_id is null and r.event_id = c.event_id)),
         d.id,
         d.version,
         d.created_at,
         coalesce((select count(*)::int from public.draw_assignments a where a.draw_id = d.id and a.revealed_at is not null), 0)
    from public.draw_categories c
    left join public.draws d on d.category_id = c.id and d.status = 'current'
   where c.event_id = p_event_id
   order by c.sort_order, c.created_at;
$$;

-- ---------------------------------------------------------------------
-- Ninguém além da service role executa estas funções
-- ---------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'perform_draw(uuid, jsonb, uuid, boolean, uuid)',
    'cancel_draw(uuid, uuid, boolean)',
    'reveal_assignment(uuid, uuid)',
    'rotate_access_token(uuid, text, text)',
    'rate_limit_hit(text, int, int)',
    'activate_event(uuid)',
    'delete_event(uuid)',
    'event_stats(uuid)',
    'category_overview(uuid)'
  ]
  loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- Catálogo de personagens
-- ---------------------------------------------------------------------
insert into public.animation_templates (key, name, description, sort_order) values
  ('santa-dance',    'Papai Noel dançando',        'O bom velhinho mexendo o esqueleto.', 1),
  ('elf-dance',      'Duende dançando',            'Duende pulando de alegria (ou de açúcar).', 2),
  ('reindeer-crazy', 'Rena descontrolada',         'Uma rena que tomou café demais.', 3),
  ('gingerbread',    'Biscoito de gengibre',       'Crocante por fora, carente por dentro.', 4),
  ('santa-plate',    'Papai Noel com prato',       'Repetindo a farofa pela quinta vez.', 5),
  ('gift-pop',       'Surpresa na caixa',          'Saindo da caixa de presente feito mola.', 6),
  ('tree-dance',     'Dançando com a árvore',      'Arrasando na pista ao lado do pinheiro.', 7)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- Storage privado (sem políticas => apenas service role)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('querinoel-private', 'querinoel-private', false, 15728640,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm'])
on conflict (id) do update set public = false;
