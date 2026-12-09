'use client'
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { saveGifSettings, saveParticipantGifPhrases } from '@/app/admin/actions/gifs'
import { buildGifLayers, type GifContent } from '@/gif/layers'
import { gifInputHash, renderGif } from '@/gif/client'
import { GIF_ENGINE_VERSION, type SceneLayers } from '@/gif/scene'
import { fillGifText, gifFilename, resolvePhrases, type GifPhrases } from '@/gif/texts'
import { uploadInviteGif } from '@/lib/client/upload-gif'
import { downloadBlob } from '@/lib/client/clipboard'
import { GifPreview } from '@/components/gif/GifPreview'
import { useToast } from '@/components/ui/Toast'
import { InviteSharePanel, type ShareTexts } from './InviteSharePanel'

interface Person {
  id: string
  name: string
  nickname: string | null
  phone: string | null
  hasLink: boolean
  caricatureUrl: string | null
  gifHeadline: string | null
  gifKicker: string | null
  gif: { url: string; hash: string; createdAt: string; bytes: number } | null
}

type JobState = { stage: 'montando' | 'gerando' | 'enviando'; progress: number } | { stage: 'erro'; message: string }

const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`)

export function GifFactory({
  people,
  defaults,
  brand,
  edition,
  shareTexts,
}: {
  people: Person[]
  defaults: GifPhrases
  brand: string
  edition: string
  shareTexts: ShareTexts
}) {
  const router = useRouter()
  const toast = useToast()
  const [jobs, setJobs] = useState<Record<string, JobState>>({})
  const [hashes, setHashes] = useState<Record<string, string>>({})
  const [batch, setBatch] = useState<{ done: number; total: number; current: string } | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const [preview, setPreview] = useState<{ person: Person; layers: SceneLayers<HTMLCanvasElement> } | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)

  const contentFor = useCallback(
    (p: Person): GifContent | null => {
      if (!p.caricatureUrl) return null
      const apelido = p.nickname || p.name
      const phrases = resolvePhrases(defaults, p)
      const vars = { nome: p.name, apelido, edicao: edition }
      return {
        caricatureUrl: p.caricatureUrl,
        headline: fillGifText(phrases.headline, vars).toUpperCase(),
        kicker: fillGifText(phrases.kicker, vars),
        name: apelido,
        brand,
      }
    },
    [brand, defaults, edition],
  )

  // hash esperado de cada GIF => mostra "desatualizado" quando caricatura/frase mudou
  useEffect(() => {
    let alive = true
    void (async () => {
      const out: Record<string, string> = {}
      for (const p of people) {
        const c = contentFor(p)
        if (c) out[p.id] = await gifInputHash({ v: GIF_ENGINE_VERSION, ...c })
      }
      if (alive) setHashes(out)
    })()
    return () => {
      alive = false
    }
  }, [people, contentFor])

  const statusOf = (p: Person): 'sem-arte' | 'sem-gif' | 'desatualizado' | 'ok' => {
    if (!p.caricatureUrl) return 'sem-arte'
    if (!p.gif) return 'sem-gif'
    if (hashes[p.id] && hashes[p.id] !== p.gif.hash) return 'desatualizado'
    return 'ok'
  }

  const generate = useCallback(
    async (p: Person, signal?: AbortSignal) => {
      const content = contentFor(p)
      if (!content) throw new Error('Cadastre a caricatura primeiro.')
      const set = (s: JobState) => setJobs((j) => ({ ...j, [p.id]: s }))
      set({ stage: 'montando', progress: 0 })
      const layers = await buildGifLayers(content)
      const blob = await renderGif(layers, { signal, onProgress: (v) => set({ stage: 'gerando', progress: v }) })
      set({ stage: 'enviando', progress: 1 })
      const hash = await gifInputHash({ v: GIF_ENGINE_VERSION, ...content })
      const saved = await uploadInviteGif(p.id, blob, hash)
      setJobs((j) => {
        const { [p.id]: _, ...rest } = j
        void _
        return rest
      })
      return saved
    },
    [contentFor],
  )

  const generateOne = async (p: Person) => {
    try {
      const saved = await generate(p)
      toast(`GIF de ${p.nickname || p.name} pronto (${kb(saved.bytes)})! 🎉`)
      router.refresh()
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Falhou'
      setJobs((j) => ({ ...j, [p.id]: { stage: 'erro', message } }))
      toast(message, 'error')
    }
  }

  const runBatch = async (force: boolean) => {
    const queue = people.filter((p) => {
      const st = statusOf(p)
      return st !== 'sem-arte' && (force || st !== 'ok')
    })
    if (!queue.length) {
      toast('Todos os GIFs já estão em dia! ✨', 'info')
      return
    }
    const ctrl = new AbortController()
    abortRef.current = ctrl
    let ok = 0
    for (let i = 0; i < queue.length; i++) {
      const p = queue[i]!
      if (ctrl.signal.aborted) break
      setBatch({ done: i, total: queue.length, current: p.nickname || p.name })
      try {
        await generate(p, ctrl.signal)
        ok++
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') break
        setJobs((j) => ({ ...j, [p.id]: { stage: 'erro', message: e instanceof Error ? e.message : 'Falhou' } }))
      }
    }
    setBatch(null)
    abortRef.current = null
    toast(ctrl.signal.aborted ? `Parado. ${ok} GIF(s) gerado(s).` : `${ok} de ${queue.length} GIF(s) gerado(s)! 🎬`, ctrl.signal.aborted ? 'info' : 'success')
    router.refresh()
  }

  const openPreview = async (p: Person) => {
    const c = contentFor(p)
    if (!c) return
    try {
      const layers = await buildGifLayers(c)
      setPreview({ person: p, layers })
      requestAnimationFrame(() => dialogRef.current?.showModal())
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Não consegui montar a prévia', 'error')
    }
  }

  const download = async (p: Person) => {
    if (!p.gif) return
    const res = await fetch(p.gif.url, { cache: 'no-store' })
    if (!res.ok) return toast('Não consegui baixar o GIF.', 'error')
    downloadBlob(await res.blob(), gifFilename(edition, p.nickname || p.name))
  }

  const counts = useMemo(() => {
    const c = { total: people.length, ok: 0, pendentes: 0, semArte: 0 }
    for (const p of people) {
      const st = statusOf(p)
      if (st === 'ok') c.ok++
      else if (st === 'sem-arte') c.semArte++
      else c.pendentes++
    }
    return c
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [people, hashes])

  return (
    <div className="space-y-6">
      <PhraseSettings defaults={defaults} />

      <section className="card space-y-3 p-5" aria-live="polite">
        <h2 className="font-display text-2xl">⚡ Gerar em lote</h2>
        <p className="text-lg">
          {counts.ok} em dia · {counts.pendentes} sem GIF ou desatualizados · {counts.semArte} sem caricatura
        </p>
        {batch ? (
          <div className="space-y-2">
            <p className="font-round text-lg font-bold">
              Gerando {batch.done + 1} de {batch.total}: {batch.current}…
            </p>
            <div className="h-5 overflow-hidden rounded-full border-[3px] border-tinta bg-creme" role="progressbar" aria-valuemin={0} aria-valuemax={batch.total} aria-valuenow={batch.done}>
              <div className="velvet h-full transition-all" style={{ width: `${(batch.done / batch.total) * 100}%` }} />
            </div>
            <button type="button" className="btn btn-cream" onClick={() => abortRef.current?.abort()}>
              ⏹ Parar
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn btn-red" onClick={() => runBatch(false)}>
              🎬 Gerar GIFs que faltam
            </button>
            <button type="button" className="btn btn-cream" onClick={() => runBatch(true)}>
              🔁 Regenerar todos
            </button>
          </div>
        )}
      </section>

      <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {people.map((p) => (
          <GifCard
            key={p.id}
            person={p}
            status={statusOf(p)}
            job={jobs[p.id]}
            busy={!!batch}
            defaults={defaults}
            shareTexts={shareTexts}
            onGenerate={() => generateOne(p)}
            onPreview={() => openPreview(p)}
            onDownload={() => download(p)}
          />
        ))}
      </ul>

      <dialog
        ref={dialogRef}
        onClose={() => setPreview(null)}
        className="m-auto w-[min(94vw,32rem)] rounded-3xl border-4 border-tinta bg-creme p-0 shadow-[8px_8px_0_0_#2A1A14] backdrop:bg-tinta/70"
        aria-label="Prévia animada do GIF"
      >
        {preview ? (
          <div className="space-y-4 p-5">
            <h2 className="font-display text-2xl">Prévia: {preview.person.nickname || preview.person.name}</h2>
            <GifPreview layers={preview.layers} label={`Prévia animada do GIF de ${preview.person.nickname || preview.person.name}`} />
            <p className="text-base text-tinta/70">É exatamente o que vai para o GIF: 480×480, ~4 s, 12 fps, loop infinito.</p>
            <button type="button" className="btn btn-pine w-full" onClick={() => dialogRef.current?.close()}>
              Fechar
            </button>
          </div>
        ) : null}
      </dialog>
    </div>
  )
}

function GifCard({
  person: p,
  status,
  job,
  busy,
  defaults,
  shareTexts,
  onGenerate,
  onPreview,
  onDownload,
}: {
  person: Person
  status: 'sem-arte' | 'sem-gif' | 'desatualizado' | 'ok'
  job: JobState | undefined
  busy: boolean
  defaults: GifPhrases
  shareTexts: ShareTexts
  onGenerate: () => void
  onPreview: () => void
  onDownload: () => void
}) {
  const name = p.nickname || p.name
  const [editing, setEditing] = useState(false)
  const [sharing, setSharing] = useState(false)
  const running = job && job.stage !== 'erro'
  const chip = {
    'sem-arte': ['⚠️ Sem caricatura', 'bg-creme-escuro'],
    'sem-gif': ['📭 Sem GIF', 'bg-creme'],
    desatualizado: ['🔄 Desatualizado', 'bg-dourado'],
    ok: ['✅ Em dia', 'bg-alegre text-white'],
  }[status]

  return (
    <li className="card flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-2xl border-[3px] border-tinta bg-noite">
          {p.gif ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.gif.url} alt={`GIF de convite de ${name}`} className="h-full w-full object-cover" loading="lazy" />
          ) : p.caricatureUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.caricatureUrl} alt="" className="h-full w-full object-cover opacity-60" loading="lazy" />
          ) : (
            <span className="flex h-full items-center justify-center text-3xl" aria-hidden>
              🎅
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-round text-xl font-bold">{name}</p>
          <span className={`mt-1 inline-block rounded-full border-2 border-tinta px-2 text-sm font-bold ${chip[1]}`}>{chip[0]}</span>
          {p.gif ? <p className="mt-1 text-sm text-tinta/70">{kb(p.gif.bytes)} · {new Date(p.gif.createdAt).toLocaleString('pt-BR')}</p> : null}
          {p.gifHeadline || p.gifKicker ? <p className="mt-1 text-sm font-semibold text-natal">✏️ Frase personalizada</p> : null}
        </div>
      </div>

      {job ? (
        job.stage === 'erro' ? (
          <p role="alert" className="rounded-xl bg-natal/10 p-2 font-semibold text-natal">
            {job.message}
          </p>
        ) : (
          <div>
            <p className="font-round font-bold">
              {job.stage === 'montando' ? 'Montando camadas…' : job.stage === 'gerando' ? `Gerando… ${Math.round(job.progress * 100)}%` : 'Guardando no cofre…'}
            </p>
            <div className="mt-1 h-3 overflow-hidden rounded-full border-2 border-tinta bg-creme">
              <div className="h-full bg-alegre transition-all" style={{ width: `${Math.round(job.progress * 100)}%` }} />
            </div>
          </div>
        )
      ) : null}

      {status === 'sem-arte' ? (
        <p className="text-base">Envie a caricatura em “Os Envolvidos” para liberar o GIF.</p>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-sm btn-red" disabled={busy || !!running} onClick={onGenerate}>
            {p.gif ? '🔁 Regenerar' : '🎬 Gerar GIF'}
          </button>
          <button type="button" className="btn btn-sm btn-cream" disabled={!!running} onClick={onPreview}>
            👀 Prévia
          </button>
          <button type="button" className="btn btn-sm btn-white" disabled={!p.gif} onClick={onDownload}>
            💾 Baixar
          </button>
          <button type="button" className="btn btn-sm btn-cream" onClick={() => setEditing((v) => !v)} aria-expanded={editing}>
            ✏️ Frase
          </button>
          <button type="button" className="btn btn-sm btn-green col-span-2" onClick={() => setSharing((v) => !v)} aria-expanded={sharing}>
            📲 {sharing ? 'Fechar envio' : 'Enviar convite'}
          </button>
        </div>
      )}

      {editing ? <ParticipantPhraseForm person={p} defaults={defaults} onDone={() => setEditing(false)} /> : null}
      {sharing ? <InviteSharePanel compact target={{ ...p, gifUrl: p.gif?.url ?? null }} texts={shareTexts} /> : null}
    </li>
  )
}

function ParticipantPhraseForm({ person, defaults, onDone }: { person: Person; defaults: GifPhrases; onDone: () => void }) {
  const [headline, setHeadline] = useState(person.gifHeadline ?? '')
  const [kicker, setKicker] = useState(person.gifKicker ?? '')
  const [pending, start] = useTransition()
  const toast = useToast()
  const router = useRouter()
  return (
    <form
      className="space-y-2 rounded-xl border-2 border-dashed border-tinta/40 bg-creme p-3"
      onSubmit={(e) => {
        e.preventDefault()
        start(async () => {
          const r = await saveParticipantGifPhrases(person.id, { headline, kicker })
          toast(r.ok ? r.message ?? 'Salvo' : r.error, r.ok ? 'success' : 'error')
          if (r.ok) {
            onDone()
            router.refresh()
          }
        })
      }}
    >
      <label className="block">
        <span className="field-label text-base">Faixa (topo)</span>
        <input className="field" maxLength={60} value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder={defaults.headline} />
      </label>
      <label className="block">
        <span className="field-label text-base">Placa (acima do nome)</span>
        <input className="field" maxLength={60} value={kicker} onChange={(e) => setKicker(e.target.value)} placeholder={defaults.kicker} />
      </label>
      <p className="text-sm text-tinta/70">Vazio = usa a frase padrão. Variáveis: {'{nome}'}, {'{apelido}'}, {'{edicao}'}.</p>
      <button type="submit" className="btn btn-sm btn-green w-full" disabled={pending}>
        💾 Salvar frase
      </button>
    </form>
  )
}

function PhraseSettings({ defaults }: { defaults: GifPhrases }) {
  const [headline, setHeadline] = useState(defaults.headline)
  const [kicker, setKicker] = useState(defaults.kicker)
  const [pending, start] = useTransition()
  const toast = useToast()
  const router = useRouter()
  return (
    <form
      className="card space-y-3 p-5"
      onSubmit={(e) => {
        e.preventDefault()
        start(async () => {
          const r = await saveGifSettings({ headline, kicker })
          toast(r.ok ? r.message ?? 'Salvo' : r.error, r.ok ? 'success' : 'error')
          if (r.ok) router.refresh()
        })
      }}
    >
      <h2 className="font-display text-2xl">✍️ Frases padrão do convite</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="field-label">Faixa vermelha (topo)</span>
          <input className="field" required maxLength={60} value={headline} onChange={(e) => setHeadline(e.target.value)} />
        </label>
        <label className="block">
          <span className="field-label">Placa de madeira (acima do nome)</span>
          <input className="field" required maxLength={60} value={kicker} onChange={(e) => setKicker(e.target.value)} />
        </label>
      </div>
      <p className="text-base text-tinta/70">
        Variáveis: <code>{'{nome}'}</code> <code>{'{apelido}'}</code> <code>{'{edicao}'}</code>. Não existe variável de sorteio: o convite nunca revela quem tirou quem.
      </p>
      <button type="submit" className="btn btn-pine" disabled={pending}>
        💾 Salvar frases
      </button>
    </form>
  )
}
