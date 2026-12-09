import { describe, expect, it } from 'vitest'
import {
  checkFeasibility,
  cryptoRandomInt,
  describeImpossible,
  expandForbidden,
  shuffle,
  solveDraw,
  validateAssignments,
  type DrawInput,
} from '@/lib/draw/algorithm'

const people = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`)

function expectValid(input: DrawInput) {
  const res = solveDraw(input)
  expect(res.ok).toBe(true)
  if (!res.ok) return []
  expect(validateAssignments(input, res.assignments)).toEqual([])
  return res.assignments
}

describe('sorteio — básico', () => {
  it('ninguém tira a si mesmo e todos tiram/são tirados exatamente uma vez', () => {
    for (let n = 2; n <= 30; n++) {
      for (let k = 0; k < 20; k++) expectValid({ participants: people(n), forbidden: [] })
    }
  })

  it('exige ao menos 2 participantes', () => {
    expect(solveDraw({ participants: ['a'], forbidden: [] })).toEqual({
      ok: false,
      reason: { code: 'NOT_ENOUGH_PARTICIPANTS' },
    })
    expect(solveDraw({ participants: [], forbidden: [] }).ok).toBe(false)
  })

  it('detecta participante duplicado', () => {
    const r = solveDraw({ participants: ['a', 'b', 'a'], forbidden: [] })
    expect(r).toMatchObject({ ok: false, reason: { code: 'DUPLICATE_PARTICIPANT' } })
  })

  it('com 2 pessoas o resultado é forçado', () => {
    const a = expectValid({ participants: ['a', 'b'], forbidden: [] })
    expect(a).toEqual([
      { giver: 'a', receiver: 'b' },
      { giver: 'b', receiver: 'a' },
    ])
  })
})

describe('sorteio — restrições', () => {
  it('respeita restrição unilateral', () => {
    const forbidden = expandForbidden([{ giverId: 'maria', receiverId: 'fernanda', bidirectional: false }])
    for (let i = 0; i < 200; i++) {
      const a = expectValid({ participants: ['maria', 'fernanda', 'joao', 'ana'], forbidden })
      expect(a.find((x) => x.giver === 'maria')!.receiver).not.toBe('fernanda')
    }
  })

  it('unilateral NÃO proíbe o sentido contrário', () => {
    const forbidden = expandForbidden([{ giverId: 'maria', receiverId: 'fernanda', bidirectional: false }])
    let seenReverse = false
    for (let i = 0; i < 400 && !seenReverse; i++) {
      const a = expectValid({ participants: ['maria', 'fernanda', 'joao', 'ana'], forbidden })
      if (a.find((x) => x.giver === 'fernanda')!.receiver === 'maria') seenReverse = true
    }
    expect(seenReverse).toBe(true)
  })

  it('respeita restrição recíproca (bidirecional)', () => {
    const forbidden = expandForbidden([{ giverId: 'maria', receiverId: 'fernanda', bidirectional: true }])
    for (let i = 0; i < 200; i++) {
      const a = expectValid({ participants: ['maria', 'fernanda', 'joao', 'ana'], forbidden })
      expect(a.find((x) => x.giver === 'maria')!.receiver).not.toBe('fernanda')
      expect(a.find((x) => x.giver === 'fernanda')!.receiver).not.toBe('maria')
    }
  })

  it('proíbe pares recíprocos quando configurado', () => {
    for (let n = 3; n <= 12; n++) {
      for (let i = 0; i < 30; i++) {
        const input = { participants: people(n), forbidden: [], forbidReciprocal: true }
        const a = expectValid(input)
        const map = new Map(a.map((x) => [x.giver, x.receiver]))
        for (const [g, r] of map) expect(map.get(r)).not.toBe(g)
      }
    }
  })

  it('evita repetir a mesma pessoa de outra modalidade', () => {
    const p = people(6)
    const first = expectValid({ participants: p, forbidden: [] })
    const forbidden = expandForbidden([], first.map((x) => ({ giverId: x.giver, receiverId: x.receiver })))
    for (let i = 0; i < 50; i++) {
      const second = expectValid({ participants: p, forbidden })
      for (const s of second) {
        expect(first.find((f) => f.giver === s.giver)!.receiver).not.toBe(s.receiver)
      }
    }
  })

  it('funciona com muitas restrições em grupo grande', () => {
    const p = people(40)
    const forbidden = []
    // cada um não pode tirar os 10 "vizinhos" (casais, irmãos, etc.)
    for (let i = 0; i < 40; i++) for (let d = 1; d <= 10; d++) forbidden.push({ giver: `p${i}`, receiver: `p${(i + d) % 40}` })
    for (let k = 0; k < 10; k++) expectValid({ participants: p, forbidden, forbidReciprocal: true })
  })
})

describe('sorteio — cenários impossíveis', () => {
  it('pessoa sem nenhuma opção', () => {
    const r = solveDraw({
      participants: ['a', 'b', 'c'],
      forbidden: [
        { giver: 'a', receiver: 'b' },
        { giver: 'a', receiver: 'c' },
      ],
    })
    expect(r).toEqual({ ok: false, reason: { code: 'NO_OPTIONS', participant: 'a' } })
  })

  it('ninguém pode tirar uma pessoa', () => {
    const r = solveDraw({
      participants: ['a', 'b', 'c'],
      forbidden: [
        { giver: 'b', receiver: 'a' },
        { giver: 'c', receiver: 'a' },
      ],
    })
    expect(r).toEqual({ ok: false, reason: { code: 'NOBODY_CAN_GIFT', participant: 'a' } })
  })

  it('violação de Hall: dois só podem tirar a mesma pessoa', () => {
    const input: DrawInput = {
      participants: ['a', 'b', 'c', 'd'],
      forbidden: [
        { giver: 'a', receiver: 'c' },
        { giver: 'a', receiver: 'd' },
        { giver: 'b', receiver: 'c' },
        { giver: 'b', receiver: 'd' },
        // a e b só podem tirar um ao outro... isso é viável (a→b, b→a). Então trava b→a também:
        { giver: 'b', receiver: 'a' },
      ],
    }
    // b só pode tirar... ninguém além de a (proibido) => NO_OPTIONS
    expect(checkFeasibility(input)).toMatchObject({ code: 'NO_OPTIONS', participant: 'b' })

    const hall: DrawInput = {
      participants: ['a', 'b', 'c', 'd', 'e'],
      // c, d, e só podem tirar a (e uns aos outros proibidos)
      forbidden: ['c', 'd', 'e'].flatMap((g) =>
        ['b', 'c', 'd', 'e'].filter((r) => r !== g).map((r) => ({ giver: g, receiver: r })),
      ),
    }
    const reason = checkFeasibility(hall)
    expect(reason?.code).toBe('HALL_VIOLATION')
    if (reason?.code === 'HALL_VIOLATION') {
      expect(reason.givers.length).toBeGreaterThan(reason.receivers.length)
    }
    expect(solveDraw(hall).ok).toBe(false)
  })

  it('2 pessoas com recíprocos proibidos é impossível', () => {
    expect(solveDraw({ participants: ['a', 'b'], forbidden: [], forbidReciprocal: true })).toEqual({
      ok: false,
      reason: { code: 'RECIPROCAL_IMPOSSIBLE' },
    })
  })

  it('impossível só por causa da regra de recíprocos é detectado pela busca exaustiva', () => {
    // 4 pessoas, restrições que forçam dois pares fechados (a↔b, c↔d)
    const input: DrawInput = {
      participants: ['a', 'b', 'c', 'd'],
      forbidden: [
        { giver: 'a', receiver: 'c' },
        { giver: 'a', receiver: 'd' },
        { giver: 'b', receiver: 'c' },
        { giver: 'b', receiver: 'd' },
      ],
      forbidReciprocal: true,
    }
    expect(checkFeasibility(input)).toBeNull()
    expect(solveDraw(input)).toEqual({ ok: false, reason: { code: 'RECIPROCAL_IMPOSSIBLE' } })
  })

  it('gera mensagens amigáveis', () => {
    const name = (id: string) => id.toUpperCase()
    expect(describeImpossible({ code: 'NO_OPTIONS', participant: 'maria' }, name)).toContain('MARIA')
    expect(describeImpossible({ code: 'HALL_VIOLATION', givers: ['a', 'b'], receivers: ['c'] }, name)).toContain('A, B')
  })
})

describe('aleatoriedade', () => {
  it('cryptoRandomInt fica no intervalo e cobre todos os valores', () => {
    const seen = new Set<number>()
    for (let i = 0; i < 2000; i++) {
      const v = cryptoRandomInt(7)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(7)
      seen.add(v)
    }
    expect(seen.size).toBe(7)
    expect(() => cryptoRandomInt(0)).toThrow()
  })

  it('shuffle preserva elementos', () => {
    const a = people(20)
    expect(shuffle(a, cryptoRandomInt).sort()).toEqual(a.slice().sort())
  })

  it('distribuição aproximadamente uniforme entre os desarranjos de 3 pessoas', () => {
    // Com 3 pessoas há exatamente 2 desarranjos (dois ciclos). Esperamos ~50/50.
    const counts = new Map<string, number>()
    const N = 4000
    for (let i = 0; i < N; i++) {
      const r = solveDraw({ participants: ['a', 'b', 'c'], forbidden: [] })
      if (!r.ok) throw new Error('falhou')
      const key = r.assignments.map((x) => x.receiver).join('')
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    expect(counts.size).toBe(2)
    for (const c of counts.values()) expect(Math.abs(c / N - 0.5)).toBeLessThan(0.05)
  })

  it('usa o RNG injetado (determinístico em testes)', () => {
    let seed = 42
    const lcg = (max: number) => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31
      return seed % max
    }
    const r = solveDraw({ participants: people(8), forbidden: [] }, { rand: lcg })
    expect(r.ok).toBe(true)
  })
})
