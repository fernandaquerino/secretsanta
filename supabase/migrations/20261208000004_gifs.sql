-- =====================================================================
-- QUERINOEL — GIFs de convite
--
-- Os GIFs são gerados NO NAVEGADOR do admin (Canvas + gifenc + Web Worker)
-- a partir das caricaturas cadastradas, e guardados no bucket privado.
-- GIFs de revelação NUNCA são armazenados (são gerados no aparelho do
-- participante, só depois que ele descobre o amigo secreto).
-- =====================================================================

-- frases padrão do convite (variáveis: {nome}, {apelido}, {edicao})
alter table public.events
  add column if not exists gif_settings jsonb not null
  default '{"headline": "ATENÇÃO, {apelido}!", "kicker": "Seu amigo secreto foi sorteado!"}'::jsonb
  check (jsonb_typeof(gif_settings) = 'object');

-- frase personalizada por participante (null = usa a padrão do evento)
alter table public.participants
  add column if not exists gif_headline text check (char_length(gif_headline) <= 60),
  add column if not exists gif_kicker text check (char_length(gif_kicker) <= 60);

-- um GIF de convite atual por participante
create table if not exists public.generated_media (
  id              uuid primary key default gen_random_uuid(),
  event_id        uuid not null references public.events (id) on delete cascade,
  participant_id  uuid not null references public.participants (id) on delete cascade,
  kind            text not null default 'invite_gif' check (kind in ('invite_gif')),
  input_hash      text not null check (input_hash ~ '^[0-9a-f]{16,64}$'),
  storage_path    text not null unique,
  bytes           int not null check (bytes > 0 and bytes <= 10485760),
  created_at      timestamptz not null default now(),
  constraint generated_media_one_per_kind unique (participant_id, kind)
);
create index if not exists generated_media_event_idx on public.generated_media (event_id);

alter table public.generated_media enable row level security;
revoke all on public.generated_media from anon, authenticated;

-- bucket privado volta a aceitar GIF
update storage.buckets
   set public = false,
       file_size_limit = 10485760,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
 where id = 'querinoel-private';
