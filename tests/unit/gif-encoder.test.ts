import { describe, expect, it } from 'vitest'
import { TRANSPARENT_INDEX, buildPalette, composeDelta, createGifStream, deltaIndex } from '@/gif/encoder'
import { produceGif } from '@/gif/produce'
import { GIF } from '@/gif/scene'
import { fakeContext, fakeImage } from '../helpers/fake-canvas'

/** Lê blocos de um GIF (cabeçalho, extensões de controle, quadros). */
function parseGif(bytes: Uint8Array) {
  const header = String.fromCharCode(...bytes.slice(0, 6))
  const gce: Array<{ disposal: number; transparent: boolean; delay: number; index: number }> = []
  let netscape = false
  for (let i = 0; i < bytes.length - 8; i++) {
    if (bytes[i] === 0x21 && bytes[i + 1] === 0xf9 && bytes[i + 2] === 0x04) {
      const packed = bytes[i + 3]!
      gce.push({ disposal: (packed >> 2) & 7, transparent: (packed & 1) === 1, delay: bytes[i + 4]! | (bytes[i + 5]! << 8), index: bytes[i + 6]! })
    }
    if (bytes[i] === 0x21 && bytes[i + 1] === 0xff && String.fromCharCode(...bytes.slice(i + 3, i + 14)) === 'NETSCAPE2.0') netscape = true
  }
  return { header, gce, netscape, trailer: bytes[bytes.length - 1] }
}

function frame(w: number, h: number, paint: (x: number, y: number) => [number, number, number]) {
  const d = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.set([...paint(x, y), 255], (y * w + x) * 4)
  return d
}

describe('quadros delta', () => {
  it('pixels iguais viram transparentes e a composição reconstrói o quadro', () => {
    const prev = new Uint8Array([1, 2, 3, 4, 5, 6])
    const cur = new Uint8Array([1, 9, 3, 4, 7, 6])
    const d = deltaIndex(cur, prev)
    expect(Array.from(d)).toEqual([TRANSPARENT_INDEX, 9, TRANSPARENT_INDEX, TRANSPARENT_INDEX, 7, TRANSPARENT_INDEX])
    expect(Array.from(composeDelta(prev, d))).toEqual(Array.from(cur))
  })

  it('composição é exata para quadros aleatórios', () => {
    for (let k = 0; k < 20; k++) {
      const prev = Uint8Array.from({ length: 500 }, () => Math.floor(Math.random() * 255))
      const cur = prev.map((v) => (Math.random() < 0.3 ? Math.floor(Math.random() * 255) : v))
      expect(Array.from(composeDelta(prev, deltaIndex(cur, prev)))).toEqual(Array.from(cur))
    }
  })

  it('primeiro quadro é completo (sem transparência)', () => {
    const cur = new Uint8Array([1, 2, 3])
    expect(deltaIndex(cur, null)).toBe(cur)
  })
})

describe('paleta global', () => {
  it('tem 256 entradas e reserva o último índice para transparência', () => {
    const p = buildPalette([frame(16, 16, (x, y) => [x * 16, y * 16, 100])])
    expect(p.table).toHaveLength(256)
    expect(p.colors.length).toBeLessThanOrEqual(255)
    expect(p.table[TRANSPARENT_INDEX]).toEqual([255, 0, 255])
  })
})

describe('GIF em streaming', () => {
  const W = 64
  // fundo com textura estática (como uma caricatura/foto) + um bloco que anda
  const noise = (x: number, y: number) => ((x * 73856093) ^ (y * 19349663)) & 255
  const make = (n: number, moving: boolean) => {
    const frames = Array.from({ length: n }, (_, f) =>
      frame(W, W, (x, y) =>
        moving && x >= 10 + f && x < 20 + f && y >= 10 && y < 20 ? [220, 40, 50] : [noise(x, y), noise(y, x), (noise(x, y) * 3) & 255],
      ),
    )
    const pal = buildPalette(frames.slice(0, 3))
    const s = createGifStream(W, W, pal, 80)
    frames.forEach((fr) => s.addFrame(fr))
    return s.finish()
  }

  it('gera GIF89a válido, em loop infinito, 80 ms por quadro', () => {
    const g = parseGif(make(12, true))
    expect(g.header).toBe('GIF89a')
    expect(g.netscape).toBe(true)
    expect(g.trailer).toBe(0x3b)
    expect(g.gce).toHaveLength(12)
    expect(g.gce.every((c) => c.delay === 8)).toBe(true)
  })

  it('quadros 2+ usam transparência com disposal "não descartar"', () => {
    const g = parseGif(make(6, true))
    expect(g.gce[0]!.transparent).toBe(false)
    for (const c of g.gce.slice(1)) {
      expect(c.transparent).toBe(true)
      expect(c.index).toBe(TRANSPARENT_INDEX)
      expect(c.disposal).toBe(1)
    }
  })

  it('quadro sem mudança custa quase nada; só o que se mexe ocupa espaço', () => {
    const one = make(1, false).length
    const still = make(25, false).length
    const moving = make(25, true).length
    const perStill = (still - one) / 24
    const perMoving = (moving - one) / 24
    expect(perStill).toBeLessThan(one * 0.1) // só cabeçalho + "tudo transparente"
    expect(perMoving).toBeGreaterThan(perStill)
    expect(perMoving).toBeLessThan(one * 0.2)
  })
})

describe('produção completa', () => {
  it('48 quadros, progresso a cada quadro e arquivo válido', async () => {
    const { ctx } = fakeContext(GIF.size)
    const layers = {
      background: fakeImage(480, 480, 'bg'),
      caricature: fakeImage(560, 560, 'car'),
      ribbon: fakeImage(452, 74, 'rib'),
      sign: fakeImage(404, 136, 'sign'),
      brand: fakeImage(180, 46, 'brand'),
    }
    const progress: number[] = []
    const bytes = await produceGif(ctx, layers, { onProgress: (p) => progress.push(p) })
    expect(progress).toHaveLength(GIF.frames)
    expect(progress.at(-1)).toBe(1)
    const g = parseGif(bytes)
    expect(g.gce).toHaveLength(48)
    expect(g.netscape).toBe(true)
  })

  it('pode ser cancelado', async () => {
    const { ctx } = fakeContext(GIF.size)
    const img = fakeImage(100, 100, 'x')
    let n = 0
    await expect(
      produceGif(ctx, { background: img, caricature: img, ribbon: img, sign: img, brand: img }, { shouldStop: () => ++n > 3 }),
    ).rejects.toThrow('Cancelado')
  })
})
