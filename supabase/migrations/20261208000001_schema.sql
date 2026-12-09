-- =====================================================================
-- QUERINOEL — esquema principal
-- "Muita comida, pouco juízo e nenhum silêncio."
--
-- Modelo de segurança:
--   * O navegador NUNCA acessa o banco diretamente. Toda leitura/escrita
--     passa pelo servidor Next.js usando a service role key.
--   * RLS está habilitado em todas as tabelas SEM políticas para anon /
--     authenticated, ou seja: a chave pública não lê nem escreve nada.
--   * Funções sensíveis têm EXECUTE revogado de anon/authenticated.
-- =====================================================================

-- gen_random_uuid() é nativo do Postgres 13+ (sem extensões).

-- ---------------------------------------------------------------------
-- utilitário: updated_at automático
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- AdminUser
-- ---------------------------------------------------------------------
create table public.admin_users (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  email        text not null,
  display_name text,
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- AnimationTemplate (catálogo; o desenho vive no código do frontend)
-- ---------------------------------------------------------------------
create table public.animation_templates (
  key         text primary key check (key ~ '^[a-z0-9-]{2,40}$'),
  name        text not null,
  description text,
  enabled     boolean not null default true,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Event (uma linha por edição; apenas uma ativa)
-- ---------------------------------------------------------------------
create table public.events (
  id                    uuid primary key default gen_random_uuid(),
  name                  text not null default 'QUERINOEL' check (char_length(name) between 1 and 80),
  edition               text not null check (char_length(edition) between 1 and 40),
  is_active             boolean not null default false,
  event_date            date not null,
  event_time            time,
  timezone              text not null default 'America/Sao_Paulo',
  location_name         text check (char_length(location_name) <= 120),
  address               text check (char_length(address) <= 300),
  maps_url              text check (char_length(maps_url) <= 500),
  main_slogan           text not null default 'Muita comida, pouco juízo e nenhum silêncio.',
  secondary_slogan      text not null default 'O caos é tradição de família.',
  welcome_title         text not null default 'SALVE, QUERINO!',
  welcome_message       text not null default 'Chegou a época de comer como se não houvesse amanhã, falar mais alto que todo mundo e fingir que sabemos guardar segredo.',
  rules                 jsonb not null default '[]'::jsonb check (jsonb_typeof(rules) = 'array'),
  gift_value_notes      text check (char_length(gift_value_notes) <= 1000),
  wishlist_deadline     date,
  main_photo_path       text,
  forbid_repeat_across_categories boolean not null default false,
  features              jsonb not null default '{"menu": true, "gallery": true, "sounds": true, "music": false, "confetti": true}'::jsonb,
  animation_settings    jsonb not null default '{"defaultTemplate": "santa-dance", "revealSpeed": "normal"}'::jsonb,
  invite_message        text not null default E'🎅 ATENÇÃO, {apelido}! 🎄\n\nO QUERINOEL {edicao} chegou e seu amigo secreto já foi sorteado!\n\nAbra seu link pessoal (é só seu, não encaminhe!):\n{link}\n\nMuita comida, pouco juízo e nenhum silêncio. 🍗',
  reminder_message      text not null default E'⏰ Ô {apelido}, cadê sua lista de exigências?\n\nO Papai Noel tá esperando e seu amigo secreto tá perdidinho!\n\n{link}\n\nPede com moderação. Aqui ninguém é herdeiro. 😂',
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint events_edition_unique unique (name, edition)
);
create unique index events_single_active on public.events ((true)) where is_active;
create trigger events_touch before update on public.events
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Participant
-- ---------------------------------------------------------------------
create table public.participants (
  id                  uuid primary key default gen_random_uuid(),
  event_id            uuid not null references public.events (id) on delete cascade,
  name                text not null check (char_length(btrim(name)) between 1 and 80),
  nickname            text check (char_length(nickname) <= 40),
  phone               text check (phone is null or phone ~ '^[0-9]{10,15}$'),
  photo_path          text,
  face_path           text,
  character_template  text not null default 'santa-dance' references public.animation_templates (key) on update cascade,
  face_transform      jsonb not null default '{"x": 0, "y": 0, "scale": 1, "rotation": 0}'::jsonb,
  dont_want           text check (char_length(dont_want) <= 1000),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index participants_event_idx on public.participants (event_id);
create unique index participants_event_name_unique on public.participants (event_id, lower(btrim(name)));
create trigger participants_touch before update on public.participants
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- ParticipantAccessToken
--   token_hash       = HMAC-SHA256(pepper, token)  -> validação
--   token_ciphertext = AES-256-GCM(token)          -> recuperação pelo admin
-- ---------------------------------------------------------------------
create table public.participant_access_tokens (
  id                uuid primary key default gen_random_uuid(),
  participant_id    uuid not null references public.participants (id) on delete cascade,
  token_hash        text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  token_ciphertext  text not null,
  created_at        timestamptz not null default now(),
  revoked_at        timestamptz,
  last_used_at      timestamptz
);
create unique index access_tokens_one_active on public.participant_access_tokens (participant_id) where revoked_at is null;

-- ---------------------------------------------------------------------
-- DrawCategory (modalidade)
-- ---------------------------------------------------------------------
create table public.draw_categories (
  id                uuid primary key default gen_random_uuid(),
  event_id          uuid not null references public.events (id) on delete cascade,
  name              text not null check (char_length(btrim(name)) between 1 and 60),
  kind              text not null default 'custom' check (kind in ('bem', 'onca', 'tradicional', 'custom')),
  description       text check (char_length(description) <= 500),
  rules             text check (char_length(rules) <= 2000),
  min_value         numeric(10, 2) check (min_value is null or min_value >= 0),
  max_value         numeric(10, 2) check (max_value is null or max_value >= 0),
  color             text not null default 'red' check (color in ('red', 'green', 'gold', 'pine')),
  forbid_reciprocal boolean not null default false,
  sort_order        int not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint draw_categories_value_range check (min_value is null or max_value is null or min_value <= max_value)
);
create index draw_categories_event_idx on public.draw_categories (event_id);
create unique index draw_categories_event_name_unique on public.draw_categories (event_id, lower(btrim(name)));
create trigger draw_categories_touch before update on public.draw_categories
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- CategoryParticipant
-- ---------------------------------------------------------------------
create table public.category_participants (
  category_id    uuid not null references public.draw_categories (id) on delete cascade,
  participant_id uuid not null references public.participants (id) on delete cascade,
  created_at     timestamptz not null default now(),
  primary key (category_id, participant_id)
);
create index category_participants_participant_idx on public.category_participants (participant_id);

-- ---------------------------------------------------------------------
-- DrawRestriction ("Maria não pode tirar Fernanda")
--   category_id null  => vale para todas as modalidades do evento
--   bidirectional     => também "Fernanda não pode tirar Maria"
-- ---------------------------------------------------------------------
create table public.draw_restrictions (
  id             uuid primary key default gen_random_uuid(),
  event_id       uuid not null references public.events (id) on delete cascade,
  category_id    uuid references public.draw_categories (id) on delete cascade,
  giver_id       uuid not null references public.participants (id) on delete cascade,
  receiver_id    uuid not null references public.participants (id) on delete cascade,
  bidirectional  boolean not null default false,
  note           text check (char_length(note) <= 200),
  created_at     timestamptz not null default now(),
  constraint draw_restrictions_not_self check (giver_id <> receiver_id)
);
create unique index draw_restrictions_unique
  on public.draw_restrictions (event_id, coalesce(category_id, '00000000-0000-0000-0000-000000000000'::uuid), giver_id, receiver_id);
create index draw_restrictions_category_idx on public.draw_restrictions (category_id);

-- ---------------------------------------------------------------------
-- Draw / DrawAssignment
-- ---------------------------------------------------------------------
create table public.draws (
  id                uuid primary key default gen_random_uuid(),
  event_id          uuid not null references public.events (id) on delete cascade,
  category_id       uuid not null references public.draw_categories (id) on delete cascade,
  status            text not null default 'current' check (status in ('current', 'superseded', 'cancelled')),
  version           int not null default 1,
  participant_count int not null check (participant_count >= 2),
  created_by        uuid references auth.users (id) on delete set null,
  created_at        timestamptz not null default now(),
  closed_at         timestamptz
);
create unique index draws_one_current_per_category on public.draws (category_id) where status = 'current';
create index draws_event_idx on public.draws (event_id);

create table public.draw_assignments (
  id           uuid primary key default gen_random_uuid(),
  draw_id      uuid not null references public.draws (id) on delete cascade,
  category_id  uuid not null references public.draw_categories (id) on delete cascade,
  giver_id     uuid not null references public.participants (id),
  receiver_id  uuid not null references public.participants (id),
  revealed_at  timestamptz,
  created_at   timestamptz not null default now(),
  constraint draw_assignments_not_self check (giver_id <> receiver_id),
  constraint draw_assignments_giver_once unique (draw_id, giver_id),
  constraint draw_assignments_receiver_once unique (draw_id, receiver_id)
);
create index draw_assignments_giver_idx on public.draw_assignments (giver_id);
create index draw_assignments_receiver_idx on public.draw_assignments (receiver_id);
create index draw_assignments_category_idx on public.draw_assignments (category_id);

-- ---------------------------------------------------------------------
-- WishlistItem
--   category_id null => vale para qualquer modalidade
-- ---------------------------------------------------------------------
create table public.wishlist_items (
  id             uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.participants (id) on delete cascade,
  category_id    uuid references public.draw_categories (id) on delete set null,
  name           text not null check (char_length(btrim(name)) between 1 and 120),
  photo_path     text,
  url            text check (url is null or (char_length(url) <= 1000 and url ~* '^https?://')),
  size           text check (char_length(size) <= 40),
  color          text check (char_length(color) <= 40),
  approx_price   numeric(10, 2) check (approx_price is null or approx_price >= 0),
  notes          text check (char_length(notes) <= 500),
  sort_order     int not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index wishlist_items_participant_idx on public.wishlist_items (participant_id);
create trigger wishlist_items_touch before update on public.wishlist_items
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- GeneratedMedia (apenas convites; revelações NUNCA são armazenadas)
-- ---------------------------------------------------------------------
create table public.generated_media (
  id              uuid primary key default gen_random_uuid(),
  event_id        uuid not null references public.events (id) on delete cascade,
  participant_id  uuid not null references public.participants (id) on delete cascade,
  kind            text not null check (kind in ('invite_gif', 'invite_video')),
  template_key    text not null references public.animation_templates (key) on update cascade,
  input_hash      text not null check (input_hash ~ '^[0-9a-f]{16,64}$'),
  storage_path    text not null unique,
  mime_type       text not null check (mime_type in ('image/gif', 'video/mp4', 'video/webm')),
  bytes           int not null check (bytes > 0 and bytes <= 15000000),
  created_at      timestamptz not null default now(),
  constraint generated_media_unique unique (participant_id, kind, input_hash)
);
create index generated_media_participant_idx on public.generated_media (participant_id, kind, created_at desc);

-- ---------------------------------------------------------------------
-- Invitation (distribuição manual pelo WhatsApp)
-- ---------------------------------------------------------------------
create table public.invitations (
  participant_id   uuid primary key references public.participants (id) on delete cascade,
  event_id         uuid not null references public.events (id) on delete cascade,
  status           text not null default 'pending' check (status in ('pending', 'sent')),
  sent_at          timestamptz,
  reminder_count   int not null default 0 check (reminder_count >= 0),
  last_reminder_at timestamptz,
  updated_at       timestamptz not null default now()
);
create index invitations_event_idx on public.invitations (event_id);
create trigger invitations_touch before update on public.invitations
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- EventAttendance
-- ---------------------------------------------------------------------
create table public.event_attendance (
  participant_id uuid primary key references public.participants (id) on delete cascade,
  event_id       uuid not null references public.events (id) on delete cascade,
  status         text not null check (status in ('yes', 'no', 'maybe')),
  companions     int not null default 0 check (companions between 0 and 20),
  note           text check (char_length(note) <= 300),
  updated_at     timestamptz not null default now()
);
create index event_attendance_event_idx on public.event_attendance (event_id);
create trigger event_attendance_touch before update on public.event_attendance
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- MenuItem
-- ---------------------------------------------------------------------
create table public.menu_items (
  id                         uuid primary key default gen_random_uuid(),
  event_id                   uuid not null references public.events (id) on delete cascade,
  course                     text not null check (course in ('entradas', 'principais', 'acompanhamentos', 'sobremesas', 'bebidas')),
  name                       text not null check (char_length(btrim(name)) between 1 and 120),
  responsible_participant_id uuid references public.participants (id) on delete set null,
  responsible_name           text check (char_length(responsible_name) <= 80),
  notes                      text check (char_length(notes) <= 300),
  created_by_participant_id  uuid references public.participants (id) on delete set null,
  sort_order                 int not null default 0,
  created_at                 timestamptz not null default now()
);
create index menu_items_event_idx on public.menu_items (event_id, course);

-- ---------------------------------------------------------------------
-- FamilyPhoto (fotos extras da home + Arquivo de Vergonha)
-- ---------------------------------------------------------------------
create table public.family_photos (
  id            uuid primary key default gen_random_uuid(),
  event_id      uuid not null references public.events (id) on delete cascade,
  kind          text not null default 'shame' check (kind in ('extra', 'shame')),
  storage_path  text not null unique,
  caption       text check (char_length(caption) <= 200),
  year          int check (year between 1900 and 2100),
  sticker       text check (char_length(sticker) <= 40),
  sort_order    int not null default 0,
  created_at    timestamptz not null default now()
);
create index family_photos_event_idx on public.family_photos (event_id, kind);

-- ---------------------------------------------------------------------
-- CustomMessage (frases engraçadas configuráveis)
-- ---------------------------------------------------------------------
create table public.custom_messages (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.events (id) on delete cascade,
  kind        text not null check (kind in ('suspense', 'reveal', 'invite', 'wishlist_saved', 'empty_wishlist', 'menu', 'home')),
  text        text not null check (char_length(btrim(text)) between 1 and 300),
  enabled     boolean not null default true,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);
create index custom_messages_event_idx on public.custom_messages (event_id, kind);

-- ---------------------------------------------------------------------
-- Rate limit (janela fixa, compartilhado entre instâncias serverless)
-- ---------------------------------------------------------------------
create table public.rate_limits (
  key          text primary key,
  window_start timestamptz not null,
  hits         int not null
);

-- ---------------------------------------------------------------------
-- RLS: liga em tudo, sem políticas => só a service role acessa
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'admin_users', 'animation_templates', 'events', 'participants', 'participant_access_tokens',
    'draw_categories', 'category_participants', 'draw_restrictions', 'draws', 'draw_assignments',
    'wishlist_items', 'generated_media', 'invitations', 'event_attendance', 'menu_items',
    'family_photos', 'custom_messages', 'rate_limits'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end;
$$;
