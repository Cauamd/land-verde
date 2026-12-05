import { defineConfig } from 'vitest/config'

// Testes de unidade/integração do endpoint (tests/). O e2e (e2e/) roda no Playwright.
export default defineConfig({ test: { include: ['tests/**/*.test.ts'] } })
