/**
 * Supabase falso em memória: suporta a parte do query builder usada nos
 * módulos testados (filtros simples por igualdade/nulo/lista).
 */
type Row = Record<string, unknown>
type Filter = (r: Row) => boolean

export function fakeSupabase(tables: Record<string, Row[]>, rpcs: Record<string, (args: Record<string, unknown>) => { data: unknown; error: unknown }> = {}) {
  const rpcCalls: Array<{ fn: string; args: Record<string, unknown> }> = []
  const from = (table: string) => {
    tables[table] ??= []
    const filters: Filter[] = []
    let op: 'select' | 'update' | 'delete' | 'insert' = 'select'
    let payload: Row | Row[] | null = null
    let wantCount = false
    let head = false
    const b = {
      select(_cols?: string, opts?: { count?: string; head?: boolean }) {
        if (opts?.count) wantCount = true
        if (opts?.head) head = true
        return b
      },
      eq(col: string, val: unknown) {
        filters.push((r) => r[col] === val)
        return b
      },
      neq(col: string, val: unknown) {
        filters.push((r) => r[col] !== val)
        return b
      },
      is(col: string, val: null) {
        filters.push((r) => (r[col] ?? null) === val)
        return b
      },
      not(col: string) {
        filters.push((r) => r[col] !== null && r[col] !== undefined)
        return b
      },
      in(col: string, vals: unknown[]) {
        filters.push((r) => vals.includes(r[col]))
        return b
      },
      or() {
        return b
      },
      order() {
        return b
      },
      limit() {
        return b
      },
      update(v: Row) {
        op = 'update'
        payload = v
        return b
      },
      delete() {
        op = 'delete'
        return b
      },
      insert(v: Row | Row[]) {
        op = 'insert'
        payload = v
        return b
      },
      upsert(v: Row) {
        op = 'insert'
        payload = v
        return b
      },
      run(): Row[] {
        const rows = tables[table]!
        if (op === 'insert') {
          const list = (Array.isArray(payload) ? payload : [payload]) as Row[]
          const created = list.map((r) => ({ id: crypto.randomUUID(), ...r }))
          rows.push(...created)
          return created
        }
        const matched = rows.filter((r) => filters.every((f) => f(r)))
        if (op === 'update') matched.forEach((r) => Object.assign(r, payload))
        if (op === 'delete') tables[table] = rows.filter((r) => !matched.includes(r))
        return matched
      },
      async maybeSingle() {
        const r = b.run()
        return { data: r[0] ?? null, error: null }
      },
      async single() {
        const r = b.run()
        return r[0] ? { data: r[0], error: null } : { data: null, error: { message: 'not found', code: 'PGRST116' } }
      },
      then(res: (v: { data: Row[] | null; error: null; count?: number }) => unknown) {
        const r = b.run()
        return Promise.resolve(res({ data: head ? null : r, error: null, count: wantCount ? r.length : undefined }))
      },
    }
    return b
  }
  const client = {
    from,
    rpc: async (fn: string, args: Record<string, unknown>) => {
      rpcCalls.push({ fn, args })
      return rpcs[fn]?.(args) ?? { data: null, error: { message: `rpc ${fn} não simulada` } }
    },
    storage: { from: () => ({ remove: async () => ({ error: null }), upload: async () => ({ error: null }), download: async () => ({ data: null, error: null }) }) },
  }
  return { client, tables, rpcCalls }
}
