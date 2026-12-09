/** Contexto 2D falso que registra chamadas — testa a cena sem navegador. */
export function fakeContext(size = 480) {
  const calls: Array<{ fn: string; args: unknown[] }> = []
  let counter = 0
  const state: Record<string, unknown> = {}
  const ctx = new Proxy(state, {
    get(target, prop: string) {
      if (prop === 'measureText') return (t: string) => ({ width: String(t).length * 12 })
      if (prop === 'getImageData')
        return () => {
          counter++
          const data = new Uint8ClampedArray(size * size * 4)
          // fundo fixo + um "objeto" que se move a cada quadro
          for (let i = 0; i < size * size; i++) data.set([30, 20, 12, 255], i * 4)
          for (let y = 100; y < 160; y++) for (let x = 100 + counter; x < 160 + counter; x++) data.set([220, 40, 50, 255], (y * size + x) * 4)
          return { data }
        }
      if (prop in target) return target[prop]
      return (...args: unknown[]) => {
        calls.push({ fn: prop, args })
        if (prop === 'createRadialGradient' || prop === 'createLinearGradient') return { addColorStop() {} }
        return undefined
      }
    },
    set(target, prop: string, value) {
      target[prop] = value
      return true
    },
  })
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls }
}

export const fakeImage = (w: number, h: number, label: string) => ({ width: w, height: h, label }) as unknown as CanvasImageSource
