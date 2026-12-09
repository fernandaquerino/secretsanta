import { describe, expect, it } from 'vitest'
import { GIF, POSE_HOLD, caricatureMotion, renderFrame } from '@/gif/scene'
import { fakeContext, fakeImage } from '../helpers/fake-canvas'

const layers = {
  background: fakeImage(480, 480, 'bg'),
  caricature: fakeImage(560, 560, 'car'),
  ribbon: fakeImage(452, 74, 'rib'),
  sign: fakeImage(404, 136, 'sign'),
  brand: fakeImage(180, 46, 'brand'),
}
const drawnLayers = (calls: Array<{ fn: string; args: unknown[] }>) =>
  calls.filter((c) => c.fn === 'drawImage').map((c) => (c.args[0] as { label: string }).label)

describe('cena do GIF', () => {
  it('especificação: 480×480, 12 fps, 48 quadros (~4 s)', () => {
    expect(GIF.size).toBe(480)
    expect(GIF.fps).toBe(12)
    expect(GIF.frames).toBe(48)
    expect((GIF.frames * GIF.delayMs) / 1000).toBeCloseTo(3.84, 2)
  })

  it('todo quadro desenha fundo, caricatura, selo, fita e placa — nessa ordem', () => {
    for (let f = 0; f < GIF.frames; f++) {
      const { ctx, calls } = fakeContext()
      renderFrame(ctx, f, layers)
      expect(drawnLayers(calls)).toEqual(['bg', 'car', 'brand', 'rib', 'sign'])
    }
  })

  it('tem neve, partículas e pisca-pisca', () => {
    const { ctx, calls } = fakeContext()
    renderFrame(ctx, 5, layers)
    expect(calls.filter((c) => c.fn === 'arc').length).toBeGreaterThan(30) // neve
    expect(calls.filter((c) => c.fn === 'quadraticCurveTo').length).toBeGreaterThan(50) // estrelinhas
    expect(calls.filter((c) => c.fn === 'ellipse').length).toBeGreaterThanOrEqual(11) // lâmpadas
  })

  it('loop perfeito: o quadro 48 é idêntico ao quadro 0', () => {
    const a = fakeContext()
    const b = fakeContext()
    renderFrame(a.ctx, 0, layers)
    renderFrame(b.ctx, GIF.frames, layers)
    expect(JSON.stringify(b.calls)).toBe(JSON.stringify(a.calls))
  })

  it('movimento da caricatura é suave e limitado (rotação, escala, translação)', () => {
    for (let i = 0; i <= 100; i++) {
      const m = caricatureMotion(i / 100)
      expect(Math.abs(m.rotation)).toBeLessThanOrEqual((4 * Math.PI) / 180)
      expect(Math.abs(m.scale - 1)).toBeLessThanOrEqual(0.04)
      expect(Math.abs(m.dx)).toBeLessThanOrEqual(8)
      expect(m.dy).toBeLessThanOrEqual(0)
      expect(m.dy).toBeGreaterThanOrEqual(-9)
    }
    const s = caricatureMotion(0)
    const e = caricatureMotion(1)
    expect(e.rotation).toBeCloseTo(s.rotation, 10)
    expect(e.dx).toBeCloseTo(s.dx, 10)
  })

  it('a pose da caricatura se repete em pares de quadros (arquivo menor)', () => {
    const pose = (f: number) => {
      const { ctx, calls } = fakeContext()
      renderFrame(ctx, f, layers)
      const i = calls.findIndex((c) => c.fn === 'drawImage' && (c.args[0] as { label: string }).label === 'car')
      return JSON.stringify(calls.slice(i - 4, i + 1).filter((c) => ['translate', 'rotate', 'scale', 'drawImage'].includes(c.fn)))
    }
    expect(POSE_HOLD).toBe(2)
    expect(pose(2)).toBe(pose(3))
    expect(pose(2)).not.toBe(pose(4))
  })
})
