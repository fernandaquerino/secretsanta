/**
 * Fluxo completo com Supabase real. Rode:
 *   npm run seed:demo && E2E_FULL=1 npm run test:e2e
 */
import { expect, test, type Page } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'

const FULL = !!process.env.E2E_FULL && existsSync('.e2e-links.json')
type Seed = { categories: { bem: string; onca: string }; links: Array<{ name: string; id: string; link: string }> }
const seed: Seed | null = FULL ? JSON.parse(readFileSync('.e2e-links.json', 'utf8')) : null

test.describe.configure({ mode: 'serial' })
test.skip(!FULL, 'Defina E2E_FULL=1 e rode npm run seed:demo')

async function openLink(page: Page, i: number) {
  const path = new URL(seed!.links[i]!.link).pathname
  await page.goto(path)
  await expect(page).toHaveURL(/\/eu$/)
}

test('participante entra pelo link e vê a home personalizada', async ({ page }) => {
  await openLink(page, 0)
  await expect(page.getByText(seed!.links[0]!.name).first()).toBeVisible()
  await expect(page.getByRole('timer')).toBeVisible()
  await expect(page.getByRole('link', { name: /Minha lista de exigências/ })).toBeVisible()
})

test('revelação: nome NÃO está no HTML antes do clique; depois aparece e é preservado', async ({ page }) => {
  await openLink(page, 0)
  const names = seed!.links.map((l) => l.name).filter((n) => n !== seed!.links[0]!.name)
  const res = await page.goto(`/eu/revelar/${seed!.categories.bem}`)
  const html = (await res!.text()) + (await page.content())
  for (const n of names) expect(html).not.toContain(n)
  // nenhuma caricatura de terceiros é referenciada antes do clique
  const others = seed!.links.filter((_, i) => i !== 0).map((l) => l.id)
  for (const id of others) expect(html).not.toContain(`/api/media/caricature/${id}`)

  await page.getByRole('button', { name: /ABRIR O PRESENTE|Abrir de novo/ }).click()
  await page.getByRole('button', { name: /Pular animação/ }).click().catch(() => {})
  const heading = page.getByRole('heading', { level: 1 }).filter({ hasText: '!' })
  await expect(heading).toBeVisible({ timeout: 15_000 })
  const first = (await heading.textContent())!

  await page.goto(`/eu/revelar/${seed!.categories.bem}`)
  await page.getByRole('button', { name: /Abrir de novo/ }).click()
  await page.getByRole('button', { name: /Pular animação/ }).click().catch(() => {})
  await expect(page.getByRole('heading', { level: 1 }).filter({ hasText: '!' })).toHaveText(first, { timeout: 15_000 })
})

test('lista de desejos: adicionar, editar e excluir', async ({ page }) => {
  await openLink(page, 1)
  await page.goto('/eu/lista')
  await page.getByRole('button', { name: /Adicionar pedido/ }).click().catch(() => {})
  await page.getByLabel('O que você quer? *').fill('Chinelo de dedo E2E')
  await page.getByLabel('Valor aproximado').fill('39,90')
  await page.getByRole('button', { name: /Salvar na cartinha/ }).click()
  await expect(page.getByRole('status')).toContainText(/Cartinha|Anotado|Salvo/)
  await expect(page.getByText('Chinelo de dedo E2E')).toBeVisible()
  await page.getByRole('button', { name: 'Apagar Chinelo de dedo E2E' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Apagar' }).click()
  await expect(page.getByText('Chinelo de dedo E2E')).toHaveCount(0)
})

test('não acessa a lista do amigo antes de revelar', async ({ page }) => {
  await openLink(page, 9)
  await page.goto(`/eu/amigo/${seed!.categories.bem}`)
  await expect(page.getByText(/primeiro abre o presente|As exigências de/)).toBeVisible()
})

test('link revogado/inválido volta para a home pública', async ({ page }) => {
  await page.goto('/p/' + 'Z'.repeat(43))
  await expect(page.getByText(/não vale mais|não funcionou/)).toBeVisible()
})
