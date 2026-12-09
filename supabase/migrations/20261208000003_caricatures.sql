-- =====================================================================
-- QUERINOEL — caricaturas prontas
--
-- As caricaturas natalinas e a capa da família passam a ser produzidas
-- fora do sistema e apenas cadastradas pelo painel. Esta migration:
--   * remove o gerador de personagens (templates, encaixe de rosto, GIFs);
--   * adiciona a caricatura individual de cada participante;
--   * renomeia a foto principal do evento para "capa da família".
-- Arquivos continuam no bucket PRIVADO, servidos só por proxy autenticado.
-- =====================================================================

-- participantes: sai foto/rosto/personagem, entra a caricatura
alter table public.participants add column if not exists caricature_path text;
alter table public.participants
  drop column if exists face_path,
  drop column if exists photo_path,
  drop column if exists face_transform,
  drop column if exists character_template;

-- GIFs serão tratados numa etapa futura, com modelagem própria
drop table if exists public.generated_media;
drop table if exists public.animation_templates;

-- capa da família
alter table public.events rename column main_photo_path to cover_path;

-- configurações de animação: não existe mais "personagem padrão"
alter table public.events alter column animation_settings set default '{"revealSpeed": "normal"}'::jsonb;
update public.events set animation_settings = animation_settings - 'defaultTemplate';

-- bucket: agora só imagens
update storage.buckets
   set public = false,
       file_size_limit = 10485760,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
 where id = 'querinoel-private';
