/**
 * Dados de demonstração 100% FICTÍCIOS (nomes inventados e avatares desenhados).
 *
 *   node --env-file=.env.local scripts/seed-demo.ts [--draw] [--reset]
 *
 *   --draw   já executa os sorteios (pelo mesmo algoritmo do servidor)
 *   --reset  apaga a edição de demonstração antes de recriar
 *
 * Variáveis opcionais: SEED_ADMIN_EMAIL e SEED_ADMIN_PASSWORD criam o admin.
 * Os links individuais são impressos e gravados em .e2e-links.json (gitignored).
 */
import { createClient } from '@supabase/supabase-js'
import sharp from 'sharp'
import { writeFileSync } from 'node:fs'
import { encryptToken, generateToken, hashToken, participantLink } from '../src/lib/tokens.ts'
import { expandForbidden, solveDraw } from '../src/lib/draw/algorithm.ts'
import { PEOPLE, caricatureSvg } from './demo-art.ts'

const need = (k: string) => {
  const v = process.env[k]
  if (!v) throw new Error(`Defina ${k} (use --env-file=.env.local)`)
  return v
}
const url = need('NEXT_PUBLIC_SUPABASE_URL')
const service = need('SUPABASE_SERVICE_ROLE_KEY')
const appUrl = need('APP_URL')
const pepper = Buffer.from(need('TOKEN_PEPPER'), 'base64')
const key = Buffer.from(need('TOKEN_ENCRYPTION_KEY'), 'base64')
const bucketName = process.env.STORAGE_BUCKET || 'querinoel-private'
const args = new Set(process.argv.slice(2))
const db = createClient(url, service, { auth: { persistSession: false } })

function ok<T>(r: { data: T; error: { message: string } | null }, what: string): NonNullable<T> {
  if (r.error) throw new Error(`${what}: ${r.error.message}`)
  return r.data as NonNullable<T>
}

async function upload(path: string, buf: Buffer, type: string) {
  ok(await db.storage.from(bucketName).upload(path, buf, { contentType: type, upsert: true }), `upload ${path}`)
}

async function main() {
  const edition = '2026 (demo)' // aparece como "QUERINOEL 2026 (demo)"
  if (args.has('--reset')) {
    const old = ok(await db.from('events').select('id').eq('edition', edition), 'buscar demo')
    for (const e of old ?? []) ok(await db.rpc('delete_event', { p_event_id: e.id }), 'apagar demo')
  }

  if (process.env.SEED_ADMIN_EMAIL && process.env.SEED_ADMIN_PASSWORD) {
    const { data, error } = await db.auth.admin.createUser({ email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD, email_confirm: true })
    const userId = data.user?.id ?? (await db.auth.admin.listUsers()).data.users.find((u) => u.email === process.env.SEED_ADMIN_EMAIL)?.id
    if (error && !userId) throw error
    if (userId) await db.from('admin_users').upsert({ user_id: userId, email: process.env.SEED_ADMIN_EMAIL })
    console.log(`👑 Admin: ${process.env.SEED_ADMIN_EMAIL}`)
  }

  const ev = ok(
    await db
      .from('events')
      .insert({
        edition,
        event_date: '2026-12-25',
        event_time: '19:00',
        location_name: 'Casa da Vó Cotinha (fictícia)',
        address: 'Rua da Farofa, 25 — Bairro do Panetone',
        rules: [
          'Proibido falar de política antes da sobremesa.',
          'Quem chegar atrasado lava a louça.',
          'Amigo da Onça: quanto mais inútil, melhor.',
          'A farofa da Vó é intocável. Literalmente.',
        ],
        gift_value_notes: 'No Amigo do Bem, capriche. No Amigo da Onça, a criatividade vale mais que o preço.',
        wishlist_deadline: '2026-12-18',
      })
      .select('id')
      .single(),
    'evento',
  )
  ok(await db.rpc('activate_event', { p_event_id: ev.id }), 'ativar evento')

  const ids: string[] = []
  const links: Array<{ name: string; id: string; link: string }> = []
  for (const p of PEOPLE) {
    const row = ok(
      await db.from('participants').insert({ event_id: ev.id, name: p.name, nickname: p.nickname }).select('id').single(),
      `participante ${p.name}`,
    )
    const art = await sharp(Buffer.from(caricatureSvg(p))).webp({ quality: 88 }).toBuffer()
    const caricaturePath = `${ev.id}/caricatures/${crypto.randomUUID()}.webp`
    await upload(caricaturePath, art, 'image/webp')
    ok(await db.from('participants').update({ caricature_path: caricaturePath }).eq('id', row.id), 'caricatura')
    ok(await db.from('invitations').insert({ participant_id: row.id, event_id: ev.id }), 'convite')
    const token = generateToken()
    ok(await db.rpc('rotate_access_token', { p_participant_id: row.id, p_token_hash: hashToken(token, pepper), p_ciphertext: encryptToken(token, key, row.id) }), 'token')
    ids.push(row.id)
    links.push({ name: p.nickname, id: row.id, link: participantLink(appUrl, token) })
  }

  const bem = ok(await db.from('draw_categories').insert({ event_id: ev.id, name: 'Amigo do Bem', kind: 'bem', color: 'green', min_value: 80, max_value: 150, description: 'Presente de verdade, com carinho.', sort_order: 0 }).select('id').single(), 'bem')
  const onca = ok(await db.from('draw_categories').insert({ event_id: ev.id, name: 'Amigo da Onça', kind: 'onca', color: 'red', max_value: 30, description: 'Quanto mais inútil, melhor.', forbid_reciprocal: true, sort_order: 1 }).select('id').single(), 'onça')
  ok(await db.from('category_participants').insert(ids.map((id) => ({ category_id: bem.id, participant_id: id }))), 'membros bem')
  ok(await db.from('category_participants').insert(ids.slice(2).map((id) => ({ category_id: onca.id, participant_id: id }))), 'membros onça')

  // casais fictícios não se tiram
  const restrictions = [
    { giver_id: ids[0], receiver_id: ids[1], bidirectional: true, note: 'Vó e Vô' },
    { giver_id: ids[2], receiver_id: ids[3], bidirectional: true, note: 'Casal' },
    { giver_id: ids[8], receiver_id: ids[4], bidirectional: false, note: 'Beto sempre tira a Lulu' },
  ]
  ok(await db.from('draw_restrictions').insert(restrictions.map((r) => ({ ...r, event_id: ev.id }))), 'restrições')

  ok(
    await db.from('wishlist_items').insert([
      { participant_id: ids[0], name: 'Pantufa de vaquinha', size: '37', color: 'Malhada', approx_price: 70, notes: 'Bem quentinha, que o pé gela.' },
      { participant_id: ids[0], name: 'Livro de palavras cruzadas (nível difícil)', approx_price: 25 },
      { participant_id: ids[2], name: 'Panela de pressão elétrica', url: 'https://exemplo.com.br/panela', approx_price: 140 },
      { participant_id: ids[3], name: 'Pente de bigode com estojo', approx_price: 35, notes: 'O bigode merece.' },
      { participant_id: ids[5], name: 'Fone sem fio', color: 'Preto', approx_price: 150 },
      { participant_id: ids[5], category_id: onca.id, name: 'Qualquer coisa que pisque', notes: 'Amigo da Onça: me surpreenda.' },
    ]),
    'listas',
  )
  ok(await db.from('participants').update({ dont_want: 'Meia. Por favor, meia não.' }).eq('id', ids[3]), 'não quero')

  ok(
    await db.from('menu_items').insert([
      { event_id: ev.id, course: 'principais', name: 'Peru assado', responsible_participant_id: ids[0] },
      { event_id: ev.id, course: 'acompanhamentos', name: 'Farofa da Vó (intocável)', responsible_participant_id: ids[0] },
      { event_id: ev.id, course: 'principais', name: 'Pernil', responsible_participant_id: ids[8] },
      { event_id: ev.id, course: 'sobremesas', name: 'Pavê (é pra ver ou pra comer?)', responsible_participant_id: ids[3] },
      { event_id: ev.id, course: 'bebidas', name: 'Refri e suco', responsible_participant_id: ids[5] },
    ]),
    'cardápio',
  )
  ok(
    await db.from('custom_messages').insert([
      { event_id: ev.id, kind: 'reveal', text: 'O Tio Bigode já está rindo de você.' },
      { event_id: ev.id, kind: 'suspense', text: 'A Vó já sabe, mas não conta…' },
    ]),
    'frases',
  )

  if (args.has('--draw')) {
    for (const cat of [bem, onca]) {
      const mem = ok(await db.from('category_participants').select('participant_id').eq('category_id', cat.id), 'membros')!.map((m) => m.participant_id as string)
      const forb = expandForbidden(restrictions.map((r) => ({ giverId: r.giver_id!, receiverId: r.receiver_id!, bidirectional: r.bidirectional })).filter((r) => mem.includes(r.giverId) && mem.includes(r.receiverId)))
      const res = solveDraw({ participants: mem, forbidden: forb, forbidReciprocal: cat.id === onca.id })
      if (!res.ok) throw new Error(`sorteio impossível: ${res.reason.code}`)
      ok(await db.rpc('perform_draw', { p_category_id: cat.id, p_assignments: res.assignments.map((a) => ({ giver_id: a.giver, receiver_id: a.receiver })), p_expected_draw_id: null, p_allow_revealed: false, p_actor: null }), 'sorteio')
    }
    console.log('🎲 Sorteios realizados (resultado não exibido).')
  }

  writeFileSync('.e2e-links.json', JSON.stringify({ eventId: ev.id, categories: { bem: bem.id, onca: onca.id }, links }, null, 2))
  console.log('\n🎄 Demo criada! Links individuais (fictícios):')
  for (const l of links) console.log(`  ${l.name.padEnd(20)} ${l.link}`)
}

main().catch((e) => {
  console.error('❌', e instanceof Error ? e.message : e)
  process.exit(1)
})
