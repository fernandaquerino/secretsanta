import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test.describe('páginas públicas', () => {
  test('home explica o link individual e tem identidade QUERINOEL', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: /Cadê seu link, Querino/ })).toBeVisible()
    await expect(page.getByText('Muita comida, pouco juízo e nenhum silêncio.').first()).toBeVisible()
    await expect(page.getByText('Feito com amor, farofa e um pouco de desespero. ❤️')).toBeVisible()
  })

  test('cabeçalhos de privacidade e não indexação', async ({ request }) => {
    const res = await request.get('/')
    expect(res.headers()['x-robots-tag']).toContain('noindex')
    expect(res.headers()['referrer-policy']).toBe('no-referrer')
    expect(res.headers()['x-frame-options']).toBe('DENY')
    const robots = await (await request.get('/robots.txt')).text()
    expect(robots).toMatch(/Disallow: \//)
    const p = await request.get('/p/qualquer-coisa')
    expect(p.headers()['cache-control']).toContain('no-store')
  })

  test('link de convite: token nunca vai pro HTML e some da URL', async ({ page, request }) => {
    const token = 'A'.repeat(43)
    const r = await request.get(`/p/${token}`, { maxRedirects: 0 })
    expect(r.status()).toBe(303)
    expect(r.headers()['location']).toBe(`/abrir#${token}`)
    expect(await r.text()).not.toContain(token)
    const page2 = await request.get('/abrir')
    expect(await page2.text()).not.toContain(token)
    await page.goto(`/p/${token}`)
    await expect(page).toHaveURL(/\/abrir$/)
    expect(await page.content()).not.toContain(token)
    await expect(page.getByText(/não vale mais|Deu ruim|não funcionou/)).toBeVisible()
  })

  test('Open Graph genérico, sem dados privados', async ({ page }) => {
    await page.goto('/p/' + 'B'.repeat(43))
    const og = await page.locator('meta[property="og:title"]').getAttribute('content')
    expect(og).toContain('QUERINOEL')
    const robots = await page.locator('meta[name="robots"]').getAttribute('content')
    expect(robots).toContain('noindex')
  })

  test('área do participante exige link válido', async ({ page }) => {
    await page.goto('/eu')
    await expect(page).toHaveURL(/link=invalido/)
    await expect(page.getByText('Ops! Esse link não funciona mais.')).toBeVisible()
  })

  test('mídia privada não é acessível sem sessão', async ({ request }) => {
    const r = await request.get('/api/media/caricature/00000000-0000-4000-8000-000000000000')
    expect(r.status()).toBe(404)
    const cover = await request.get('/api/media/cover/00000000-0000-4000-8000-000000000000')
    expect(cover.status()).toBe(404)
    const bad = await request.get('/api/media/qualquer/xyz')
    expect(bad.status()).toBe(404)
  })

  test('admin exige login', async ({ page }) => {
    await page.goto('/admin/login')
    await expect(page.getByRole('heading', { name: 'Central de Comando da Farofa' })).toBeVisible()
  })
})

test.describe('acessibilidade (axe)', () => {
  for (const path of ['/', '/admin/login']) {
    test(`sem violações graves em ${path}`, async ({ page }) => {
      await page.goto(path)
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
      expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([])
    })
  }
})

test.describe('mobile', () => {
  test('botões principais têm área de toque generosa', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'só mobile')
    await page.goto('/admin/login')
    const box = await page.getByRole('button', { name: /Entrar/ }).boundingBox()
    expect(box!.height).toBeGreaterThanOrEqual(48)
  })
})
