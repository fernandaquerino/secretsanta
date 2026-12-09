/**
 * Algoritmo do sorteio — "Evitando Treta".
 *
 * Puro (sem I/O) para ser testável. Garante:
 *   - ninguém tira a si mesmo;
 *   - cada pessoa tira exatamente uma e é tirada exatamente uma vez;
 *   - respeita pares proibidos (restrições unilaterais/recíprocas,
 *     repetição entre modalidades);
 *   - opcionalmente proíbe pares recíprocos (A→B e B→A).
 *
 * Estratégia:
 *   1. Viabilidade rápida: emparelhamento bipartido máximo (Kuhn). Se não
 *      existe emparelhamento perfeito, o cenário é IMPOSSÍVEL — e dá pra
 *      explicar o porquê (pessoa sem opções, ou grupo de Hall violado).
 *   2. Busca: backtracking randomizado com heurística MRV (escolhe sempre
 *      quem tem menos opções) e candidatos embaralhados com RNG
 *      criptográfico. Como as opções são embaralhadas a cada nível, toda
 *      solução válida tem chance de sair.
 *   3. Se a busca esgota todas as possibilidades, é impossível (útil para
 *      a regra de recíprocos, que não é bipartida).
 */

export type RandomInt = (maxExclusive: number) => number

export interface DrawInput {
  participants: string[]
  /** Pares proibidos já expandidos: giver não pode tirar receiver. */
  forbidden: Array<{ giver: string; receiver: string }>
  forbidReciprocal?: boolean
}

export interface Assignment {
  giver: string
  receiver: string
}

export type DrawResult =
  | { ok: true; assignments: Assignment[]; attempts: number }
  | { ok: false; reason: ImpossibleReason }

export type ImpossibleReason =
  | { code: 'NOT_ENOUGH_PARTICIPANTS' }
  | { code: 'DUPLICATE_PARTICIPANT'; participant: string }
  | { code: 'NO_OPTIONS'; participant: string }
  | { code: 'NOBODY_CAN_GIFT'; participant: string }
  | { code: 'HALL_VIOLATION'; givers: string[]; receivers: string[] }
  | { code: 'RECIPROCAL_IMPOSSIBLE' }
  | { code: 'SEARCH_EXHAUSTED' }
  | { code: 'SEARCH_LIMIT' }

/** RNG criptográfico (Web Crypto — funciona no Node e no navegador). */
export const cryptoRandomInt: RandomInt = (maxExclusive) => {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) throw new RangeError('maxExclusive inválido')
  if (maxExclusive === 1) return 0
  // rejeição para evitar viés de módulo
  const limit = Math.floor(0x1_0000_0000 / maxExclusive) * maxExclusive
  const buf = new Uint32Array(1)
  for (;;) {
    globalThis.crypto.getRandomValues(buf)
    const v = buf[0]!
    if (v < limit) return v % maxExclusive
  }
}

export function shuffle<T>(items: readonly T[], rand: RandomInt): T[] {
  const a = items.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1)
    ;[a[i], a[j]] = [a[j]!, a[i]!]
  }
  return a
}

/** Matriz de opções: allowed[g] = receivers possíveis para g. */
export function buildOptions(input: DrawInput): Map<string, Set<string>> {
  const forbidden = new Set(input.forbidden.map((f) => `${f.giver}\u0000${f.receiver}`))
  const options = new Map<string, Set<string>>()
  for (const g of input.participants) {
    const set = new Set<string>()
    for (const r of input.participants) {
      if (g !== r && !forbidden.has(`${g}\u0000${r}`)) set.add(r)
    }
    options.set(g, set)
  }
  return options
}

/** Emparelhamento bipartido máximo (Kuhn). Retorna receiver -> giver. */
function maxMatching(givers: string[], options: Map<string, Set<string>>): Map<string, string> {
  const matchOfReceiver = new Map<string, string>()
  const tryAugment = (g: string, seen: Set<string>): boolean => {
    for (const r of options.get(g) ?? []) {
      if (seen.has(r)) continue
      seen.add(r)
      const owner = matchOfReceiver.get(r)
      if (owner === undefined || tryAugment(owner, seen)) {
        matchOfReceiver.set(r, g)
        return true
      }
    }
    return false
  }
  for (const g of givers) tryAugment(g, new Set())
  return matchOfReceiver
}

/**
 * Verifica viabilidade sem considerar a regra de recíprocos.
 * Em caso de falha, devolve um grupo de Hall violado (pessoas que, juntas,
 * só podem tirar menos gente do que elas mesmas) — ótimo para explicar ao admin.
 */
export function checkFeasibility(input: DrawInput): ImpossibleReason | null {
  const people = input.participants
  if (people.length < 2) return { code: 'NOT_ENOUGH_PARTICIPANTS' }
  const seen = new Set<string>()
  for (const p of people) {
    if (seen.has(p)) return { code: 'DUPLICATE_PARTICIPANT', participant: p }
    seen.add(p)
  }
  const options = buildOptions(input)
  for (const g of people) {
    if ((options.get(g)?.size ?? 0) === 0) return { code: 'NO_OPTIONS', participant: g }
  }
  for (const r of people) {
    if (!people.some((g) => options.get(g)?.has(r))) return { code: 'NOBODY_CAN_GIFT', participant: r }
  }
  const matching = maxMatching(people, options)
  if (matching.size === people.length) {
    if (input.forbidReciprocal && people.length === 2) return { code: 'RECIPROCAL_IMPOSSIBLE' }
    return null
  }

  // König: a partir de um giver livre, os vértices alcançáveis por caminhos
  // alternantes formam um conjunto S com |N(S)| < |S|.
  const giverOfReceiver = matching
  const matchedGivers = new Set(matching.values())
  const free = people.find((g) => !matchedGivers.has(g))!
  const S = new Set<string>([free])
  const N = new Set<string>()
  const queue = [free]
  while (queue.length) {
    const g = queue.shift()!
    for (const r of options.get(g) ?? []) {
      if (N.has(r)) continue
      N.add(r)
      const owner = giverOfReceiver.get(r)
      if (owner && !S.has(owner)) {
        S.add(owner)
        queue.push(owner)
      }
    }
  }
  return { code: 'HALL_VIOLATION', givers: [...S], receivers: [...N] }
}

export interface SolveOptions {
  rand?: RandomInt
  /** Limite de nós explorados por tentativa (proteção contra explosão). */
  maxSteps?: number
  /** Reinícios aleatórios se uma tentativa bater o limite. */
  maxAttempts?: number
}

export function solveDraw(input: DrawInput, opts: SolveOptions = {}): DrawResult {
  const rand = opts.rand ?? cryptoRandomInt
  const maxSteps = opts.maxSteps ?? 200_000
  const maxAttempts = opts.maxAttempts ?? 8

  const infeasible = checkFeasibility(input)
  if (infeasible) return { ok: false, reason: infeasible }

  const options = buildOptions(input)
  const people = input.participants
  const reciprocal = !!input.forbidReciprocal

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const giverToReceiver = new Map<string, string>()
    const takenReceivers = new Set<string>()
    let steps = 0
    let hitLimit = false

    const available = (g: string): string[] => {
      const out: string[] = []
      for (const r of options.get(g)!) {
        if (takenReceivers.has(r)) continue
        if (reciprocal && giverToReceiver.get(r) === g) continue
        out.push(r)
      }
      return out
    }

    // Poda: todo receiver ainda livre precisa de pelo menos um giver livre que possa tirá-lo.
    const receiversStillCoverable = (): boolean => {
      for (const r of people) {
        if (takenReceivers.has(r)) continue
        let ok = false
        for (const g of people) {
          if (giverToReceiver.has(g)) continue
          if (!options.get(g)!.has(r)) continue
          if (reciprocal && giverToReceiver.get(r) === g) continue
          ok = true
          break
        }
        if (!ok) return false
      }
      return true
    }

    const search = (): boolean => {
      if (++steps > maxSteps) {
        hitLimit = true
        return false
      }
      if (giverToReceiver.size === people.length) return true

      // MRV: giver livre com menos opções; empate decidido aleatoriamente.
      let best: string | null = null
      let bestOpts: string[] = []
      for (const g of shuffle(people, rand)) {
        if (giverToReceiver.has(g)) continue
        const o = available(g)
        if (o.length === 0) return false
        if (best === null || o.length < bestOpts.length) {
          best = g
          bestOpts = o
          if (o.length === 1) break
        }
      }
      if (best === null) return true

      for (const r of shuffle(bestOpts, rand)) {
        giverToReceiver.set(best, r)
        takenReceivers.add(r)
        if (receiversStillCoverable() && search()) return true
        giverToReceiver.delete(best)
        takenReceivers.delete(r)
        if (hitLimit) return false
      }
      return false
    }

    if (search()) {
      const assignments = people.map((g) => ({ giver: g, receiver: giverToReceiver.get(g)! }))
      return { ok: true, assignments, attempts: attempt }
    }
    if (!hitLimit) {
      return { ok: false, reason: reciprocal ? { code: 'RECIPROCAL_IMPOSSIBLE' } : { code: 'SEARCH_EXHAUSTED' } }
    }
  }
  return { ok: false, reason: { code: 'SEARCH_LIMIT' } }
}

/** Valida um resultado (usado em testes e como cinto de segurança antes de persistir). */
export function validateAssignments(input: DrawInput, assignments: Assignment[]): string[] {
  const errors: string[] = []
  const people = new Set(input.participants)
  const givers = new Set<string>()
  const receivers = new Set<string>()
  const forbidden = new Set(input.forbidden.map((f) => `${f.giver}\u0000${f.receiver}`))
  const pairs = new Map<string, string>()
  for (const { giver, receiver } of assignments) {
    if (!people.has(giver)) errors.push(`giver desconhecido: ${giver}`)
    if (!people.has(receiver)) errors.push(`receiver desconhecido: ${receiver}`)
    if (giver === receiver) errors.push(`auto-sorteio: ${giver}`)
    if (givers.has(giver)) errors.push(`giver repetido: ${giver}`)
    if (receivers.has(receiver)) errors.push(`receiver repetido: ${receiver}`)
    if (forbidden.has(`${giver}\u0000${receiver}`)) errors.push(`restrição violada: ${giver}→${receiver}`)
    givers.add(giver)
    receivers.add(receiver)
    pairs.set(giver, receiver)
  }
  if (givers.size !== people.size) errors.push('nem todo mundo tirou alguém')
  if (receivers.size !== people.size) errors.push('nem todo mundo foi tirado')
  if (input.forbidReciprocal) {
    for (const [g, r] of pairs) if (pairs.get(r) === g) errors.push(`par recíproco: ${g}↔${r}`)
  }
  return errors
}

export interface RestrictionLike {
  giverId: string
  receiverId: string
  bidirectional: boolean
}

/** Expande restrições (incluindo recíprocas) + pares já sorteados em outras modalidades. */
export function expandForbidden(
  restrictions: RestrictionLike[],
  otherCategoryPairs: Array<{ giverId: string; receiverId: string }> = [],
): Array<{ giver: string; receiver: string }> {
  const out: Array<{ giver: string; receiver: string }> = []
  for (const r of restrictions) {
    out.push({ giver: r.giverId, receiver: r.receiverId })
    if (r.bidirectional) out.push({ giver: r.receiverId, receiver: r.giverId })
  }
  for (const p of otherCategoryPairs) out.push({ giver: p.giverId, receiver: p.receiverId })
  return out
}

/** Mensagem amigável (pt-BR) para cenários impossíveis. */
export function describeImpossible(reason: ImpossibleReason, nameOf: (id: string) => string): string {
  switch (reason.code) {
    case 'NOT_ENOUGH_PARTICIPANTS':
      return 'Precisa de pelo menos 2 pessoas pra ter amigo secreto. Sozinho é só autopresente.'
    case 'DUPLICATE_PARTICIPANT':
      return `${nameOf(reason.participant)} aparece duas vezes na modalidade.`
    case 'NO_OPTIONS':
      return `${nameOf(reason.participant)} não pode tirar ninguém com as restrições atuais. Libera alguém aí!`
    case 'NOBODY_CAN_GIFT':
      return `Ninguém pode tirar ${nameOf(reason.participant)} com as restrições atuais. Coitado(a)!`
    case 'HALL_VIOLATION':
      return `Matematicamente impossível: ${reason.givers.map(nameOf).join(', ')} só podem tirar ${
        reason.receivers.length === 0 ? 'ninguém' : reason.receivers.map(nameOf).join(', ')
      } — tem mais gente que opção. Remova alguma restrição.`
    case 'RECIPROCAL_IMPOSSIBLE':
      return 'Com "proibir pares recíprocos" ligado, essa combinação não fecha (com 2 pessoas, por exemplo, é impossível).'
    case 'SEARCH_EXHAUSTED':
      return 'Testamos todas as combinações possíveis e nenhuma respeita todas as regras.'
    case 'SEARCH_LIMIT':
      return 'As regras estão apertadas demais e o sorteio não encontrou uma solução a tempo. Tente aliviar as restrições.'
  }
}
