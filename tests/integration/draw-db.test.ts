/**
 * Integração com Postgres real (PGlite/WASM) aplicando as migrations do projeto.
 * Cobre: persistência atômica, concorrência, travas, revelação, tokens, rate limit.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { createTestDb } from '../helpers/pglite'
import { solveDraw, expandForbidden } from '@/lib/draw/algorithm'

let db: PGlite

async function one<T>(sql: string, params: unknown[] = []): Promise<T> {
  const r = await db.query<T>(sql, params)
  return r.rows[0] as T
}

async function seed(n = 4) {
  const ev = await one<{ id: string }>(`insert into events (edition, event_date, is_active) values ('2026', '2026-12-25', true) returning id`)
  const people: string[] = []
  for (let i = 0; i < n; i++) {
    const p = await one<{ id: string }>(`insert into participants (event_id, name) values ($1, $2) returning id`, [ev.id, `Pessoa ${i}`])
    people.push(p.id)
  }
  const cat = await one<{ id: string }>(`insert into draw_categories (event_id, name, kind) values ($1, 'Amigo do Bem', 'bem') returning id`, [ev.id])
  for (const p of people) await db.query(`insert into category_participants (category_id, participant_id) values ($1, $2)`, [cat.id, p])
  return { eventId: ev.id, categoryId: cat.id, people }
}

function cycle(people: string[]) {
  return people.map((g, i) => ({ giver_id: g, receiver_id: people[(i + 1) % people.length]! }))
}

async function draw(categoryId: string, assignments: unknown, expected: string | null = null, allowRevealed = false) {
  return one<{ perform_draw: { draw_id: string; version: number; participants: number } }>(
    `select perform_draw($1, $2::jsonb, $3, $4, null)`,
    [categoryId, JSON.stringify(assignments), expected, allowRevealed],
  ).then((r) => r.perform_draw)
}

async function expectDbError(p: Promise<unknown>, code: string) {
  await expect(p).rejects.toThrow(code)
}

beforeEach(async () => {
  db = await createTestDb()
})

describe('perform_draw — persistência atômica', () => {
  it('grava um sorteio completo e válido', async () => {
    const { categoryId, people } = await seed(5)
    const out = await draw(categoryId, cycle(people))
    expect(out.version).toBe(1)
    expect(out.participants).toBe(5)
    const rows = await db.query(`select * from draw_assignments where draw_id = $1`, [out.draw_id])
    expect(rows.rows).toHaveLength(5)
  })

  it('aceita o resultado do algoritmo real', async () => {
    const { categoryId, people } = await seed(12)
    const r = solveDraw({ participants: people, forbidden: expandForbidden([]) })
    if (!r.ok) throw new Error('falhou')
    await draw(categoryId, r.assignments.map((a) => ({ giver_id: a.giver, receiver_id: a.receiver })))
  })

  it('rejeita sorteio incompleto, duplicado ou com auto-sorteio — e não grava nada', async () => {
    const { categoryId, people } = await seed(4)
    const [a, b, c, d] = people as [string, string, string, string]
    await expectDbError(draw(categoryId, cycle(people).slice(0, 3)), 'INVALID_ASSIGNMENT_SET')
    await expectDbError(
      draw(categoryId, [
        { giver_id: a, receiver_id: b },
        { giver_id: b, receiver_id: b },
        { giver_id: c, receiver_id: d },
        { giver_id: d, receiver_id: a },
      ]),
      'INVALID_ASSIGNMENT_SET',
    )
    await expectDbError(
      draw(categoryId, [
        { giver_id: a, receiver_id: a },
        { giver_id: b, receiver_id: c },
        { giver_id: c, receiver_id: d },
        { giver_id: d, receiver_id: b },
      ]),
      'SELF_ASSIGNMENT',
    )
    const count = await one<{ n: number }>(`select count(*)::int as n from draws`)
    expect(count.n).toBe(0)
    const asg = await one<{ n: number }>(`select count(*)::int as n from draw_assignments`)
    expect(asg.n).toBe(0)
  })

  it('rejeita participante de fora da modalidade', async () => {
    const { categoryId, people, eventId } = await seed(3)
    const intruder = await one<{ id: string }>(`insert into participants (event_id, name) values ($1, 'Intruso') returning id`, [eventId])
    const bad = cycle([...people.slice(0, 2), intruder.id])
    await expectDbError(draw(categoryId, bad), 'INVALID_ASSIGNMENT_SET')
  })

  it('revalida restrições unilaterais e recíprocas no banco', async () => {
    const { categoryId, people, eventId } = await seed(3)
    const [a, b] = people as [string, string]
    await db.query(`insert into draw_restrictions (event_id, category_id, giver_id, receiver_id, bidirectional) values ($1, $2, $3, $4, true)`, [eventId, categoryId, b, a])
    // ciclo a->b->c->a: a tirou b (proibido pela recíproca b<->a)
    await expectDbError(draw(categoryId, cycle(people)), 'RESTRICTION_VIOLATION')
  })

  it('revalida a regra de pares recíprocos', async () => {
    const { categoryId, people } = await seed(4)
    await db.query(`update draw_categories set forbid_reciprocal = true where id = $1`, [categoryId])
    const [a, b, c, d] = people as [string, string, string, string]
    await expectDbError(
      draw(categoryId, [
        { giver_id: a, receiver_id: b },
        { giver_id: b, receiver_id: a },
        { giver_id: c, receiver_id: d },
        { giver_id: d, receiver_id: c },
      ]),
      'RECIPROCAL_VIOLATION',
    )
    await draw(categoryId, cycle(people))
  })

  it('impede repetir a mesma pessoa em outra modalidade quando configurado', async () => {
    const { categoryId, people, eventId } = await seed(4)
    await db.query(`update events set forbid_repeat_across_categories = true where id = $1`, [eventId])
    const cat2 = await one<{ id: string }>(`insert into draw_categories (event_id, name, kind) values ($1, 'Amigo da Onça', 'onca') returning id`, [eventId])
    for (const p of people) await db.query(`insert into category_participants values ($1, $2)`, [cat2.id, p])
    await draw(categoryId, cycle(people))
    await expectDbError(draw(cat2.id, cycle(people)), 'CROSS_CATEGORY_REPEAT')
    await draw(cat2.id, cycle([...people].reverse()))
  })
})

describe('perform_draw — concorrência e refazer', () => {
  it('clique duplo: o segundo sorteio com o mesmo "expected" é rejeitado', async () => {
    const { categoryId, people } = await seed(4)
    await draw(categoryId, cycle(people), null)
    await expectDbError(draw(categoryId, cycle(people), null), 'DRAW_CONFLICT')
    const current = await one<{ n: number }>(`select count(*)::int as n from draws where status = 'current'`)
    expect(current.n).toBe(1)
  })

  it('sorteios simultâneos: exatamente um vence', async () => {
    const { categoryId, people } = await seed(6)
    const results = await Promise.allSettled([draw(categoryId, cycle(people)), draw(categoryId, cycle([...people].reverse())), draw(categoryId, cycle(people))])
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    expect(results.filter((r) => r.status === 'rejected').every((r) => String((r as PromiseRejectedResult).reason).includes('DRAW_CONFLICT'))).toBe(true)
    const asg = await one<{ n: number }>(`select count(*)::int as n from draw_assignments`)
    expect(asg.n).toBe(6)
  })

  it('refazer incrementa a versão e substitui as atribuições', async () => {
    const { categoryId, people } = await seed(4)
    const first = await draw(categoryId, cycle(people))
    const second = await draw(categoryId, cycle([...people].reverse()), first.draw_id)
    expect(second.version).toBe(2)
    const old = await one<{ status: string }>(`select status from draws where id = $1`, [first.draw_id])
    expect(old.status).toBe('superseded')
    const total = await one<{ n: number }>(`select count(*)::int as n from draw_assignments`)
    expect(total.n).toBe(4)
  })

  it('exige confirmação extra se alguém já revelou', async () => {
    const { categoryId, people } = await seed(4)
    const first = await draw(categoryId, cycle(people))
    await db.query(`select * from reveal_assignment($1, $2)`, [people[0], categoryId])
    await expectDbError(draw(categoryId, cycle([...people].reverse()), first.draw_id, false), 'ALREADY_REVEALED')
    const again = await draw(categoryId, cycle([...people].reverse()), first.draw_id, true)
    expect(again.version).toBe(2)
    const revealed = await one<{ n: number }>(`select count(*)::int as n from draw_assignments where revealed_at is not null`)
    expect(revealed.n).toBe(0)
  })

  it('cancelar sorteio destranca a modalidade', async () => {
    const { categoryId, people, eventId } = await seed(3)
    const d = await draw(categoryId, cycle(people))
    const extra = await one<{ id: string }>(`insert into participants (event_id, name) values ($1, 'Atrasado') returning id`, [eventId])
    await expectDbError(db.query(`insert into category_participants values ($1, $2)`, [categoryId, extra.id]), 'CATEGORY_LOCKED')
    await db.query(`select cancel_draw($1, $2, false)`, [categoryId, d.draw_id])
    await db.query(`insert into category_participants values ($1, $2)`, [categoryId, extra.id])
  })
})

describe('travas de integridade após o sorteio', () => {
  it('bloqueia mudanças de participantes, restrições e regras', async () => {
    const { categoryId, people, eventId } = await seed(4)
    await draw(categoryId, cycle(people))
    await expectDbError(db.query(`delete from category_participants where participant_id = $1`, [people[0]]), 'CATEGORY_LOCKED')
    await expectDbError(
      db.query(`insert into draw_restrictions (event_id, category_id, giver_id, receiver_id) values ($1, $2, $3, $4)`, [eventId, categoryId, people[0], people[1]]),
      'CATEGORY_LOCKED',
    )
    await expectDbError(
      db.query(`insert into draw_restrictions (event_id, category_id, giver_id, receiver_id) values ($1, null, $2, $3)`, [eventId, people[0], people[1]]),
      'CATEGORY_LOCKED',
    )
    await expectDbError(db.query(`update draw_categories set forbid_reciprocal = true where id = $1`, [categoryId]), 'CATEGORY_LOCKED')
    await expectDbError(db.query(`update events set forbid_repeat_across_categories = true where id = $1`, [eventId]), 'CATEGORY_LOCKED')
    // apagar participante sorteado também é bloqueado
    await expect(db.query(`delete from participants where id = $1`, [people[0]])).rejects.toThrow()
    // mudanças inofensivas continuam liberadas
    await db.query(`update draw_categories set name = 'Novo nome', max_value = 200 where id = $1`, [categoryId])
    await db.query(`update participants set nickname = 'Apelido' where id = $1`, [people[0]])
  })

  it('apagar a edição inteira funciona mesmo com sorteio (bypass explícito)', async () => {
    const { categoryId, people, eventId } = await seed(3)
    await draw(categoryId, cycle(people))
    await db.query(`select delete_event($1)`, [eventId])
    const n = await one<{ n: number }>(`select count(*)::int as n from participants`)
    expect(n.n).toBe(0)
    // o bypass não vaza para fora da função
    const again = await seed(3)
    await draw(again.categoryId, cycle(again.people))
    await expectDbError(db.query(`delete from category_participants where category_id = $1`, [again.categoryId]), 'CATEGORY_LOCKED')
  })
})

describe('reveal_assignment', () => {
  it('revela só a atribuição do próprio participante e preserva o resultado', async () => {
    const { categoryId, people } = await seed(4)
    await draw(categoryId, cycle(people))
    const first = await one<{ receiver_id: string; first_time: boolean; revealed_at: string }>(`select * from reveal_assignment($1, $2)`, [people[0], categoryId])
    expect(first.receiver_id).toBe(people[1])
    expect(first.first_time).toBe(true)
    const second = await one<{ receiver_id: string; first_time: boolean; revealed_at: string }>(`select * from reveal_assignment($1, $2)`, [people[0], categoryId])
    expect(second.receiver_id).toBe(people[1])
    expect(second.first_time).toBe(false)
    expect(String(second.revealed_at)).toBe(String(first.revealed_at))
    // ninguém mais foi marcado como revelado
    const n = await one<{ n: number }>(`select count(*)::int as n from draw_assignments where revealed_at is not null`)
    expect(n.n).toBe(1)
  })

  it('sem sorteio ou fora da modalidade => NO_ASSIGNMENT', async () => {
    const { categoryId, people, eventId } = await seed(3)
    await expectDbError(db.query(`select * from reveal_assignment($1, $2)`, [people[0], categoryId]), 'NO_ASSIGNMENT')
    await draw(categoryId, cycle(people))
    const outsider = await one<{ id: string }>(`insert into participants (event_id, name) values ($1, 'De fora') returning id`, [eventId])
    await expectDbError(db.query(`select * from reveal_assignment($1, $2)`, [outsider.id, categoryId]), 'NO_ASSIGNMENT')
  })

  it('event_stats só devolve contagens (sem nomes nem pares)', async () => {
    const { categoryId, people, eventId } = await seed(4)
    await draw(categoryId, cycle(people))
    await db.query(`select * from reveal_assignment($1, $2)`, [people[2], categoryId])
    const s = await one<{ event_stats: Record<string, unknown> }>(`select event_stats($1)`, [eventId])
    expect(s.event_stats.revealed).toBe(1)
    expect(s.event_stats.assignments).toBe(4)
    const json = JSON.stringify(s.event_stats)
    for (const p of people) expect(json).not.toContain(p)
    expect(json).not.toContain('Pessoa')
  })
})

describe('tokens de acesso', () => {
  it('rotate_access_token mantém só um link ativo e revoga o anterior', async () => {
    const { people } = await seed(2)
    const h1 = 'a'.repeat(64)
    const h2 = 'b'.repeat(64)
    await db.query(`select rotate_access_token($1, $2, 'c1')`, [people[0], h1])
    await db.query(`select rotate_access_token($1, $2, 'c2')`, [people[0], h2])
    const rows = await db.query<{ token_hash: string; revoked_at: string | null }>(`select token_hash, revoked_at from participant_access_tokens where participant_id = $1 order by created_at`, [people[0]])
    expect(rows.rows).toHaveLength(2)
    expect(rows.rows.filter((r) => r.revoked_at === null).map((r) => r.token_hash)).toEqual([h2])
  })

  it('não permite dois links ativos nem hash fora do formato', async () => {
    const { people } = await seed(1)
    await db.query(`insert into participant_access_tokens (participant_id, token_hash, token_ciphertext) values ($1, $2, 'x')`, [people[0], 'c'.repeat(64)])
    await expect(db.query(`insert into participant_access_tokens (participant_id, token_hash, token_ciphertext) values ($1, $2, 'x')`, [people[0], 'd'.repeat(64)])).rejects.toThrow()
    await expect(db.query(`insert into participant_access_tokens (participant_id, token_hash, token_ciphertext) values ($1, 'token-em-texto-puro', 'x')`, [people[0]])).rejects.toThrow()
  })
})

describe('rate limit', () => {
  it('permite até o limite dentro da janela', async () => {
    const results: boolean[] = []
    for (let i = 0; i < 5; i++) {
      const r = await one<{ rate_limit_hit: boolean }>(`select rate_limit_hit('k', 3, 60)`)
      results.push(r.rate_limit_hit)
    }
    expect(results).toEqual([true, true, true, false, false])
    const other = await one<{ rate_limit_hit: boolean }>(`select rate_limit_hit('outra', 3, 60)`)
    expect(other.rate_limit_hit).toBe(true)
  })
})

describe('constraints', () => {
  it('ninguém se restringe a si mesmo e valores são coerentes', async () => {
    const { eventId, people } = await seed(2)
    await expect(db.query(`insert into draw_restrictions (event_id, giver_id, receiver_id) values ($1, $2, $2)`, [eventId, people[0]])).rejects.toThrow()
    await expect(db.query(`insert into draw_categories (event_id, name, min_value, max_value) values ($1, 'X', 100, 50)`, [eventId])).rejects.toThrow()
    await expect(db.query(`insert into wishlist_items (participant_id, name, url) values ($1, 'Item', 'javascript:alert(1)')`, [people[0]])).rejects.toThrow()
    await expect(db.query(`insert into events (edition, event_date, is_active) values ('2027', '2027-12-25', true)`)).rejects.toThrow()
  })
})
