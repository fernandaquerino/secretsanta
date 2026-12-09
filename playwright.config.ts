import { defineConfig, devices } from '@playwright/test'

const PORT = Number(process.env.E2E_PORT ?? 3210)

/**
 * E2E em dois níveis:
 *   - básico (sempre): páginas públicas, cabeçalhos de segurança, acessibilidade, mobile.
 *   - completo (E2E_FULL=1): precisa de Supabase configurado em .env.local e
 *     `npm run seed:demo` (gera .e2e-links.json com links fictícios).
 */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure', locale: 'pt-BR' },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
