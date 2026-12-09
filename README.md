# 🎅 QUERINOEL 2026 — O Natal Oficial da Família Querino

> **Muita comida, pouco juízo e nenhum silêncio.**
> _O caos é tradição de família._

Aplicação web full-stack para organizar o Natal e o amigo secreto da família Querino (25/12/2026): sorteios com restrições, links individuais pelo WhatsApp, revelação animada com as **caricaturas natalinas** de cada familiar, listas de desejos, cardápio, manual da farofa e o temido Arquivo de Vergonha.

> As caricaturas e a capa da família são **artes produzidas fora do sistema** e apenas cadastradas pelo painel. Nenhum participante, nome ou imagem individual fica no código. A pasta `references/` é só referência visual de desenvolvimento (ignorada pelo git) e nunca é servida em produção.

---

## Sumário

1. [O que tem aqui](#o-que-tem-aqui)
2. [Stack](#stack)
3. [Arquitetura e segurança](#arquitetura-e-segurança)
4. [Configurando do zero](#configurando-do-zero)
5. [Rodando localmente](#rodando-localmente)
6. [Deploy na Vercel](#deploy-na-vercel)
7. [Usando no dia a dia](#usando-no-dia-a-dia)
8. [Testes](#testes)
9. [Estrutura de pastas](#estrutura-de-pastas)
10. [Dúvidas comuns](#dúvidas-comuns)

---

## O que tem aqui

**Participante** (sem conta, sem senha, sem app — só o link do WhatsApp)

- Página inicial personalizada: capa da família, a **própria caricatura** da pessoa (“Olha você aí!”), placa de madeira com o nome, pisca-pisca, contagem regressiva em bolas de Natal e mensagem de boas-vindas.
- Uma caixa de presente por modalidade (Amigo do Bem, Amigo da Onça…).
- **Revelação cinematográfica** (Motion + CSS + canvas-confetti, sem GIF): caixa tremendo cada vez mais, frases de suspense, contagem 3-2-1, tampa voando com clarão e confete, e a **caricatura de quem foi sorteado** saltando da caixa sobre raios de luz, com neve e partículas douradas ao fundo e o nome surgindo letra por letra numa placa de madeira. Pode pular e repetir. Sons opcionais, sem autoplay; respeita “reduzir movimento”.
- **GIF da revelação (opcional)**: só aparece depois que a pessoa descobriu o amigo secreto. É gerado no próprio aparelho, com aviso de “bico calado”, e **nunca vai para o servidor**.
- **Minha Lista de Exigências** em formato de cartinha ao Papai Noel (só o nome é obrigatório; foto, link, tamanho, cor, valor e observações opcionais), separada por modalidade quando necessário, mais “o que eu NÃO quero ganhar”.
- **Presentes do meu amigo secreto** — só depois de revelar. Nunca mostra quem tirou você.
- **Manual da Farofa** (data, local, regras, valores, confirmação de presença), **Cardápio** colaborativo (“Eu levo!”) e **Arquivo de Vergonha** (mural de Polaroids).

**Administração — Central de Comando da Farofa**

- Indicadores: participantes, convites enviados, revelações (só contagem), listas preenchidas/pendentes, presenças, restrições, dias restantes.
- **Capa da família** e **caricatura de cada participante**: upload direto (tocar ou arrastar), com prévia, troca e remoção. Na lista de envolvidos dá para enviar todas as caricaturas sem abrir cada pessoa.
- **Os Envolvidos**: cadastro, modalidades, link individual (copiar, regenerar, revogar).
- **Sorteios**: modalidades independentes com valores, regras, cores; restrições unilaterais/recíprocas, por modalidade ou globais; “proibir pares recíprocos”; “proibir repetir pessoa entre modalidades”. Sorteio no servidor, atômico, com confirmação dupla para refazer se alguém já revelou. **O admin nunca vê o resultado.**
- **Fábrica de GIFs**: GIF de convite de cada participante (480×480, ~4 s, 12 fps, loop infinito, neve, partículas douradas, pisca-pisca, caricatura balançando, nome em letreiro dourado). Prévia animada, gerar um, **gerar todos** (com progresso e botão de parar), regenerar, frases padrão e personalizadas por pessoa, aviso de GIF desatualizado, baixar com o nome da pessoa, guardar no storage privado e enviar pelo WhatsApp.
- **Central de convites**: copiar link/mensagem, abrir conversa (`wa.me`), compartilhar o **GIF de convite** (ou a caricatura, se ainda não houver GIF) + mensagem pela folha nativa (Web Share API). O plano B salva o arquivo e abre o WhatsApp com mensagem e link preenchidos. Também tem lembretes e marcação **manual** de enviado.
- Configuração completa do evento, frases engraçadas, cardápio, fotos, e **edições anuais** (copiando participantes e modalidades do ano anterior).

---

## Stack

| Camada | Escolha |
| --- | --- |
| App | Next.js 16 (App Router, Server Actions, Proxy), React 19, TypeScript estrito |
| UI | Tailwind CSS v4, fontes Lilita One / Fredoka / Nunito / Dancing Script |
| Formulários | React Hook Form + Zod (mesmos esquemas no cliente e no servidor) |
| Dados | Supabase PostgreSQL (migrations SQL, funções transacionais, RLS) |
| Auth admin | Supabase Auth (e-mail e senha) + tabela `admin_users` |
| Arquivos | Supabase Storage **privado**, servido por proxy autenticado |
| Animação | Motion (springs, entradas, revelação), CSS (bokeh, pisca-pisca, raios), canvas-confetti |
| GIFs | Canvas API + `gifenc` + Web Worker (OffscreenCanvas), com plano B na thread principal |
| Imagens | `sharp` no servidor (re-encode, remove EXIF/GPS, redimensiona) |
| Testes | Vitest, PGlite (Postgres em WASM), Playwright + axe-core |
| Deploy | Vercel + Supabase (planos gratuitos dão conta) |

---

## Arquitetura e segurança

### Princípios

- **O navegador nunca fala com o banco.** Todas as leituras e escritas passam pelo servidor Next.js usando a service role. O RLS está ligado em todas as tabelas **sem nenhuma política**, então a chave pública (anon) não lê nem escreve nada. As funções SQL sensíveis têm `EXECUTE` revogado de `anon`/`authenticated`.
- **A service role nunca vai para o frontend.** `src/lib/supabase/admin.ts` importa `server-only` e o build quebra se alguém tentar usá-la num componente de cliente.

### Links individuais

| Item | Como funciona |
| --- | --- |
| Token | 32 bytes aleatórios (`crypto.randomBytes`), base64url. |
| Validação | O banco guarda só `HMAC-SHA256(TOKEN_PEPPER, token)`. |
| Recuperação | O admin pode recopiar o link: o token também é guardado cifrado com **AES-256-GCM** (`TOKEN_ENCRYPTION_KEY`), com o id do participante como dado autenticado. Adulteração ou troca de linha é detectada. |
| Revogação | `rotate_access_token` revoga o link antigo e grava o novo numa transação. No máximo um link ativo por pessoa (índice único parcial). |
| Abertura | `/p/<token>` é um _route handler_ que responde **303 → `/abrir#<token>`**. O fragmento `#` nunca é enviado ao servidor, não aparece em logs, Referer nem HTML. A página `/abrir` lê o fragmento, limpa a URL e troca o token por um **cookie httpOnly** (`POST /api/session`, com rate limit). |
| Pré-visualização | O robô do WhatsApp só vê metadados genéricos e não abre sessão. |
| Celular compartilhado | “Sair deste aparelho” apaga o cookie. Abrir o link de outra pessoa troca a sessão. |

### Sorteio

1. Carrega participantes e restrições (unilaterais e recíprocas, por modalidade ou globais) e, se configurado, os pares já sorteados em outras modalidades.
2. Faz uma **verificação de viabilidade** com emparelhamento bipartido máximo. Se não existe emparelhamento perfeito, explica o porquê ao admin: quem ficou sem opção, ou o grupo de pessoas que só pode tirar menos gente do que elas mesmas (Hall/König).
3. Roda um **backtracking randomizado** com heurística MRV e poda, usando RNG criptográfico (`crypto.getRandomValues` com rejeição para evitar viés). Isso cobre também a regra de pares recíprocos, que não é bipartida. Se a busca esgota todas as possibilidades, o cenário é impossível.
4. Persiste com a função `perform_draw`, que:
   - trava a modalidade com `SELECT … FOR UPDATE`;
   - exige o `expected_draw_id` visto pelo admin, então clique duplo ou duas abas dão `DRAW_CONFLICT` em vez de dois sorteios;
   - bloqueia refazer se alguém já revelou, a menos que o admin confirme explicitamente;
   - **revalida tudo no banco** (conjunto de pessoas, auto-sorteio, restrições, recíprocos, repetição entre modalidades) antes de gravar;
   - garante com `UNIQUE (draw_id, giver_id)` e `UNIQUE (draw_id, receiver_id)` que ninguém tira ou é tirado duas vezes.
5. Depois do sorteio, **triggers trancam** participantes, restrições e regras da modalidade. Para mudar, o admin cancela o sorteio (`cancel_draw`), com alerta extra se alguém já revelou.

### Revelação sem vazamento

- A página `/eu/revelar/[id]` só sabe se existe sorteio e se já foi aberto. **O nome e a caricatura nunca estão no HTML inicial, nos metadados, na URL nem no bundle.**
- A URL da caricatura de outra pessoa só passa a funcionar depois que **você** revelou aquela pessoa: antes disso, o proxy responde 404. Ela é pré-carregada durante o suspense, depois do clique, para aparecer inteira no “TCHARAM”.
- O resultado só sai pela Server Action `revealAction`, depois do clique. Ela chama `reveal_assignment(<participante da sessão>, <modalidade>)`, sem aceitar id de participante vindo do cliente, e grava `revealed_at` só na primeira vez. Acessos posteriores mostram o mesmo resultado.
- O painel admin só recebe contagens (`event_stats`, `category_overview`), nunca pares.

### Arquivos privados

| Aspecto | Como funciona |
| --- | --- |
| Armazenamento | Bucket `querinoel-private` (não público), caminhos com UUID aleatório. |
| Entrega | Proxy `/api/media/<tipo>/<id>` com autorização por recurso. O participante vê só a **própria caricatura**, a caricatura de quem **ele revelou**, a capa e as fotos do próprio evento, fotos da própria lista e da lista de quem revelou. Sem autorização a resposta é **404**, para não permitir enumeração. |
| Cabeçalhos | `Cache-Control: private, no-store`, `nosniff`, `CORP same-origin`. |
| Uploads | Validados por **assinatura binária** (não pela extensão), com limite de tamanho, re-encode com `sharp` (remove EXIF, inclusive GPS) e redimensionamento. Caricaturas e capa viram WEBP de alta qualidade (preserva transparência). Se a arte já cabe no limite, o navegador envia o arquivo original; senão reduz antes. |

### Outras proteções

- Rate limit em Postgres (`rate_limit_hit`, janela fixa, compartilhado entre instâncias serverless) para sessão, revelação, escrita, upload, login e sorteio.
- Cabeçalhos globais: `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex…`, `X-Frame-Options: DENY`, HSTS e `Permissions-Policy`. Mais `robots.txt` bloqueando tudo e `no-store` em todas as áreas privadas.
- Open Graph genérico, sem nomes, fotos ou tokens.

### GIFs: como são feitos

- **Sem IA, sem serviço pago, sem servidor sofrendo**: tudo acontece no navegador. As camadas estáticas (fundo quente com bokeh, caricatura em moldura de adesivo, fita com a frase, placa de madeira com o nome, selo QUERINOEL) são montadas uma vez na thread principal, onde as fontes da página estão carregadas. Depois elas vão como `ImageBitmap` para um **Web Worker**, que compõe os 48 quadros num `OffscreenCanvas` e codifica com `gifenc`. Se o navegador não tiver Worker/OffscreenCanvas, o mesmo código roda na thread principal.
- **Um único desenho** (`src/gif/scene.ts`) serve para o GIF, a prévia animada do painel e a neve/partículas da revelação. Ele é determinístico por quadro, então o loop fecha sem “pulo” (testado).
- **Otimizado para WhatsApp**:
  - fundo estático e paleta global única, sem pontilhado;
  - **quadros delta**: a partir do 2º quadro, todo pixel igual ao anterior vira transparente;
  - a caricatura muda de pose a cada 2 quadros, enquanto neve, partículas e luzes seguem a 12 fps.

  Com caricaturas reais de 1254 px, o GIF saiu com **1,5 a 1,7 MB** (antes da otimização: 3,1 MB), gerado em menos de 1 s. A decodificação no Chromium confirmou os 48 quadros completos e o loop infinito.
- **Tempo**: o formato GIF mede em centésimos de segundo, então cada quadro dura 80 ms. Os 48 quadros dão ~3,8 s.
- **Privacidade**:
  - GIFs de convite contêm **só a caricatura e o nome do próprio destinatário**. As frases só aceitam `{nome}`, `{apelido}` e `{edicao}`; não existe variável de sorteio, e a validação rejeita qualquer outra.
  - Os GIFs vão para o bucket privado por URL de upload assinada. O servidor confere a assinatura binária (`GIF89a`) e o tamanho antes de registrar, e só o admin e o próprio participante conseguem abrir.
  - GIFs de revelação nunca são armazenados.
- **Desatualizado?** Cada GIF guarda um hash das entradas (caricatura, frases, nome, versão do visual). Se algo mudou, o card mostra “🔄 Desatualizado” e “Gerar GIFs que faltam” refaz só esses.

---

## Configurando do zero

### 1. Supabase

1. Crie um projeto em [supabase.com](https://supabase.com) (o plano gratuito serve).
2. Aplique as migrations, em ordem. Escolha um caminho:
   - **SQL Editor:** cole e rode, em ordem, `supabase/migrations/20261208000001_schema.sql`, `…000002_functions.sql`, `…000003_caricatures.sql` e `…000004_gifs.sql`.
   - **CLI:** `npx supabase link --project-ref <ref>` e depois `npx supabase db push`.

   As migrations criam tabelas, índices, constraints, triggers, funções e o **bucket privado** `querinoel-private` (imagens e GIFs).
3. Em **Authentication → Providers**, deixe só e-mail/senha e **desative o cadastro público** (“Allow new users to sign up”).
4. Crie o usuário admin em **Authentication → Users → Add user**, com e-mail e senha forte e o e-mail já confirmado.
5. Pegue a URL, a `anon key` e a `service_role key` em **Project Settings → API**.

### 2. Variáveis de ambiente

```bash
cp .env.example .env.local
npm run secrets   # gera TOKEN_PEPPER e TOKEN_ENCRYPTION_KEY
```

Preencha o `.env.local`. Em `ADMIN_EMAILS`, coloque o e-mail do admin: ele vira administrador automaticamente no primeiro login (bootstrap). Se preferir, insira direto:

```sql
insert into admin_users (user_id, email)
select id, email from auth.users where email = 'organizacao@exemplo.com';
```

> ⚠️ **Guarde `TOKEN_PEPPER` e `TOKEN_ENCRYPTION_KEY` com carinho.** Se trocar o pepper, todos os links param de funcionar. Se trocar a chave de cifra, os links continuam funcionando, mas o admin não consegue mais recopiá-los (basta regenerar).

---

## Rodando localmente

```bash
npm install
npm run dev            # http://localhost:3000
```

- Participante: abra um link individual (veja o seed abaixo).
- Admin: http://localhost:3000/admin
- Em desenvolvimento existem duas páginas de apoio, que retornam 404 em produção:
  - `/dev/revelacao`: a revelação com dados fictícios (escolha uma imagem local, inclusive para testar o GIF da revelação);
  - `/dev/gif`: laboratório que gera um GIF a partir de uma imagem local e mostra tamanho e tempo.

### Dados de demonstração (100% fictícios)

```bash
npm run seed:demo
```

O seed cria a edição “2026 (demo)” com 10 familiares inventados (Vó Cotinha, Tio Bigode, Tia Fifi…) e **caricaturas fictícias desenhadas em SVG** (`scripts/demo-art.ts`, nenhuma imagem real), além de modalidades, restrições, listas, cardápio e frases. Ele também já faz os sorteios e imprime os links individuais, que ficam salvos em `.e2e-links.json` (ignorado pelo git). Com `SEED_ADMIN_EMAIL` e `SEED_ADMIN_PASSWORD` definidos, cria também o admin.

### Supabase local (opcional)

Com Docker rodando: `npx supabase start` sobe Postgres, Auth e Storage locais usando `supabase/config.toml` e aplica as migrations. Use as chaves impressas no `.env.local`.

---

## Deploy na Vercel

1. Suba o repositório para o GitHub e importe na Vercel (framework detectado automaticamente).
2. Em **Settings → Environment Variables**, cadastre **todas** as variáveis do `.env.example`, com `APP_URL` igual à URL final (ex.: `https://querinoel.vercel.app`).
3. Faça o deploy.
4. No Supabase, em **Authentication → URL Configuration**, defina o **Site URL** com a mesma URL.
5. Entre em `/admin`, crie a edição e mãos à obra.

**Custos:** Vercel Hobby + Supabase Free dão conta de uma família inteira (e da vizinhança). Cada caricatura ocupa algumas centenas de KB no storage.

---

## Usando no dia a dia

| Passo | Onde | O que fazer |
| --- | --- | --- |
| 1 | **Edições** | Crie a edição do ano (ou copie a anterior). |
| 2 | **Evento** | Capa da família, data, horário, local, regras, mensagens do WhatsApp e recursos (cardápio, galeria, sons). |
| 3 | **Sorteios** | Crie as modalidades (atalhos para Amigo do Bem/da Onça) e as faixas de valor. |
| 4 | **Os Envolvidos** | Cadastre as pessoas e envie a caricatura de cada uma (toque no quadrinho ao lado do nome). |
| 5 | **GIFs** | Ajuste as frases, veja a prévia e toque em **Gerar GIFs que faltam**. Dá para regenerar, baixar e personalizar a frase de cada pessoa. |
| 6 | **Sorteios → modalidade** | Ajuste participantes e restrições e clique em **SORTEAR AGORA!** |
| 7 | **Convites** (ou **GIFs → Enviar convite**) | **Preparar convite → Compartilhar GIF + mensagem** (ou **Abrir WhatsApp**). Depois **marque como enviado**: nada é marcado sozinho. |
| 8 | Painel | Acompanhe os indicadores e mande **lembretes** para quem ainda não fez a lista. |

> 💡 O link é a credencial. Se alguém encaminhou o próprio link, gere um novo na página da pessoa: o antigo para de funcionar na hora.

---

## Testes

```bash
npm test               # unitários + integração (Vitest)
npm run test:e2e       # E2E básico (Playwright: páginas públicas, segurança, a11y, mobile)
npm run seed:demo && E2E_FULL=1 npm run test:e2e   # E2E completo com Supabase real
npm run typecheck && npm run lint
```

| Suíte | Cobre |
| --- | --- |
| `tests/unit/draw-algorithm` | Ninguém tira a si mesmo; 1-para-1; restrições unilaterais e recíprocas; recíprocos proibidos; repetição entre modalidades; cenários impossíveis (sem opção, Hall, recíproco); uniformidade estatística; grupo grande com muitas restrições. |
| `tests/integration/draw-db` | Postgres real via **PGlite** com as migrations do projeto: persistência atômica; rejeição de sorteios incompletos/duplicados; revalidação no banco; clique duplo e sorteios simultâneos (exatamente um vence); refazer com versão; alerta de revelado; travas por trigger; cancelamento; revelação idempotente e restrita ao participante; estatísticas sem nomes; rotação de tokens; rate limit; constraints. |
| `tests/unit/authorization` | Acesso às caricaturas (a própria; a de quem revelou; nunca de outra edição; nunca antes de revelar), GIF de convite (só dono e admin), capa e fotos do evento, revelação usando só a identidade da sessão, proteção contra edição de listas alheias. |
| `tests/unit/tokens` | Aleatoriedade, hash com pepper, AES-GCM com detecção de adulteração e troca de participante. |
| `tests/unit/uploads` | Assinaturas binárias e rejeição de SVG/PHP/PDF disfarçados. |
| `tests/unit/whatsapp` | `wa.me`, telefones, mensagens e **fallback em camadas do compartilhamento** (arquivo+texto → só arquivo → só texto → baixar/copiar; cancelamento não marca nada). |
| `tests/unit/dates`, `validation`, `phrases` | Fuso do evento, contagem regressiva, valores em reais, esquemas Zod e frases. |
| `tests/e2e/public` | Cabeçalhos de privacidade, token fora do HTML/URL, OG genérico, proteção da área do participante e da mídia, axe (WCAG A/AA), alvos de toque no mobile. |
| `tests/unit/gif-encoder` | Quadros delta (composição exata), paleta global com índice transparente, GIF89a em loop com 80 ms/quadro, transparência + disposal correto, quadro parado quase sem custo, produção completa de 48 quadros e cancelamento. |
| `tests/unit/gif-scene` | 480×480 / 12 fps / 48 quadros, camadas na ordem certa, neve/partículas/pisca-pisca presentes, **loop perfeito**, movimento suave e limitado, pose em pares de quadros. |
| `tests/unit/gif-texts` | Só `{nome}`/`{apelido}`/`{edicao}`, precedência das frases, nome do arquivo com o nome da pessoa, convite padrão sem informação de sorteio. |
| `tests/integration/migrations` | Migrations do zero, RLS em todas as tabelas, bucket privado só de imagens, colunas do gerador removidas. |
| `tests/e2e/full-flow` | Entrada pelo link, **nome e caricatura ausentes do HTML antes da revelação**, resultado preservado, lista de desejos (CRUD), bloqueio da lista do amigo antes de revelar, link inválido. |

---

## Estrutura de pastas

```
supabase/
  migrations/           schema, funções transacionais, travas, storage
  config.toml           Supabase CLI (local)
scripts/
  generate-secrets.mjs  gera os segredos dos links
  seed-demo.ts          dados fictícios de demonstração
  demo-art.ts           caricaturas fictícias em SVG para o seed
src/
  app/
    page.tsx            home pública
    p/[token]/route.ts  link do WhatsApp → /abrir#token
    abrir/              troca token por cookie httpOnly
    eu/                 área do participante (+ actions.ts)
    admin/              login + (painel)/… + actions/
    api/                sessão e proxy de mídia privada
    dev/                revelação e laboratório de GIF (só dev)
  gif/                  cena, codificador (delta), camadas, Web Worker e cliente
  components/           brand (logo, placa, caricatura, bokeh…), gif (prévia, partículas), ui, participant, admin
  lib/
    draw/algorithm.ts   sorteio (puro, testável)
    server/             sessão, auth admin, acesso, mídia, rate limit, serviços
    supabase/           clientes (service role só no servidor)
    tokens.ts, validation.ts, whatsapp.ts, dates.ts, phrases.ts, uploads.ts
  proxy.ts              renova a sessão do admin em /admin
tests/                  unit, integration (PGlite), e2e (Playwright)
```

---

## Dúvidas comuns

**O admin consegue ver quem tirou quem?**
Pelo painel, não: só contagens. Tecnicamente, quem tem acesso ao banco (ou abre o link de outra pessoa) consegue. O painel avisa sobre isso para preservar a surpresa de quem organiza.

**E se o sorteio for impossível?**
O painel explica em português quem está travando (por exemplo, “Fulano não pode tirar ninguém”, ou um grupo com mais pessoas do que opções). Remova alguma restrição e tente de novo.

**O compartilhamento pelo celular não manda a imagem junto com o texto.**
Alguns aparelhos e apps aceitam só um dos dois. A central tenta arquivo+texto, depois só o arquivo, depois só o texto, e sempre deixa a mensagem copiada. Se nada funcionar, ela baixa a caricatura e você envia pelo WhatsApp.

**O GIF ficou grande demais para o WhatsApp?**
Com as caricaturas de referência, eles ficam entre 1,5 e 1,7 MB, bem abaixo do limite. Se uma arte muito detalhada passar disso, use o laboratório `/dev/gif` para medir. Cada GIF guardado também mostra o tamanho no card.

**Em que formato envio as caricaturas?**
PNG, JPG ou WEBP, de preferência quadradas (como as de referência). Até ~3,6 MB vão como estão; maiores são reduzidas no navegador. O servidor guarda em WEBP de alta qualidade, sem metadados.

**Posso trocar as frases engraçadas?**
Pode, em **Frases**. As suas entram no sorteio junto com as padrão e podem ser desligadas individualmente.

---

<p align="center"><strong>Feito com amor, farofa e um pouco de desespero. ❤️</strong><br/>
QUERINOEL — Desde sempre transformando silêncio em gritaria.</p>
