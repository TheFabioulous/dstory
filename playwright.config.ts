import { defineConfig } from '@playwright/test'

const PORT = 4173

/**
 * Tests de bout en bout : le build de production servi par `vite preview`, dans Chromium
 * (l'appli vise les navigateurs de bureau), interface en français.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'fr-FR',
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
  },
  // Agent du vrai navigateur (pas de profil d'appareil) : React Flow et les raccourcis attendent
  // ⌘ sur Mac et Ctrl ailleurs, comme `ControlOrMeta` de Playwright.
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: {
    command: `pnpm exec vite build && pnpm exec vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
