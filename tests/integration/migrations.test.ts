import { describe, expect, it } from 'vitest'
import { createTestDb } from '../helpers/pglite'

describe('migrations', () => {
  it('aplicam do zero e deixam o bucket privado (imagens + GIF)', async () => {
    const db = await createTestDb()
    const b = await db.query<{ public: boolean; allowed_mime_types: string[] }>(`select public, allowed_mime_types from storage.buckets where id = 'querinoel-private'`)
    expect(b.rows[0]?.public).toBe(false)
    expect(b.rows[0]?.allowed_mime_types).toEqual(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
  })

  it('um GIF de convite por participante, com frases personalizáveis', async () => {
    const db = await createTestDb()
    const ev = await db.query<{ id: string; gif_settings: { headline: string } }>(`insert into events (edition, event_date) values ('2026', '2026-12-25') returning id, gif_settings`)
    expect(ev.rows[0]!.gif_settings.headline).toContain('{apelido}')
    const p = await db.query<{ id: string }>(`insert into participants (event_id, name, gif_headline) values ($1, 'Ana', 'Oi!') returning id`, [ev.rows[0]!.id])
    const ins = (path: string) =>
      db.query(`insert into generated_media (event_id, participant_id, input_hash, storage_path, bytes) values ($1, $2, $3, $4, 1000)`, [ev.rows[0]!.id, p.rows[0]!.id, 'a'.repeat(32), path])
    await ins('x/gifs/1.gif')
    await expect(ins('x/gifs/2.gif')).rejects.toThrow()
    const rls = await db.query<{ relrowsecurity: boolean }>(`select relrowsecurity from pg_class where relname = 'generated_media'`)
    expect(rls.rows[0]!.relrowsecurity).toBe(true)
  })

  it('caricaturas prontas substituem o gerador de personagens', async () => {
    const db = await createTestDb()
    const cols = await db.query<{ table_name: string; column_name: string }>(`
      select table_name, column_name from information_schema.columns
      where table_schema = 'public' and table_name in ('participants', 'events')`)
    const has = (t: string, c: string) => cols.rows.some((r) => r.table_name === t && r.column_name === c)
    expect(has('participants', 'caricature_path')).toBe(true)
    for (const gone of ['face_path', 'photo_path', 'face_transform', 'character_template']) expect(has('participants', gone)).toBe(false)
    expect(has('events', 'cover_path')).toBe(true)
    expect(has('events', 'main_photo_path')).toBe(false)
    const tables = await db.query<{ n: number }>(`select count(*)::int as n from pg_tables where schemaname = 'public' and tablename = 'animation_templates'`)
    expect(tables.rows[0]?.n).toBe(0)
  })

  it('RLS ligado em todas as tabelas públicas', async () => {
    const db = await createTestDb()
    const r = await db.query<{ relname: string }>(`
      select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`)
    expect(r.rows).toEqual([])
  })
})
