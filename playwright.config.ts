import { defineConfig } from '@playwright/test'

// E2E do formulário final contra o `vite` dev (o plugin devApi serve /api/lead com o handler real).
// Sem envs: lead fica na memória e o e-mail falha (sem RESEND_API_KEY), e a resposta ainda é 200.
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  use: { baseURL: 'http://localhost:5183' },
  webServer: {
    command: 'npx vite --port 5183 --strictPort --bypass-lock',
    url: 'http://localhost:5183',
    reuseExistingServer: false,
    env: { RESEND_API_KEY: '', KV_REST_API_URL: '', LEAD_IP_SALT: 'e2e' },
  },
})
