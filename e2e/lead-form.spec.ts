import { expect, test, type Page } from '@playwright/test'

async function fill(page: Page, phone: string) {
  await page.goto('/#comecar')
  const form = page.locator('#lead-form')
  await form.scrollIntoViewIfNeeded()
  await form.getByLabel('Seu nome').fill('Maria E2E')
  await form.getByRole('textbox', { name: 'WhatsApp' }).fill(phone)
  // Dropdown customizado (select.ts) espelha o <select>: escolhe pelo select nativo.
  await page.locator('#f-type').selectOption('Alimentação', { force: true })
  await form.locator('label.chip', { hasText: 'Estoque' }).click()
  await form.locator('#f-consent').check()
  // Time-trap: o servidor recusa envio em menos de 3 s após o formulário montar.
  await page.waitForTimeout(3200)
  return form
}

test.describe('movimento reduzido', () => {
  test.use({ reducedMotion: 'reduce' })

  test('envio válido: 200 do servidor e mensagem de sucesso', async ({ page }) => {
    const form = await fill(page, '14991120001')
    const [res] = await Promise.all([page.waitForResponse('**/api/lead'), form.locator('.submit-btn').click()])
    expect(res.status()).toBe(200)
    const sent = res.request().postDataJSON()
    expect(sent).toMatchObject({ name: 'Maria E2E', businessType: 'Alimentação', modules: ['estoque'], consent: true, hp: '' })
    await expect(form).toHaveClass(/is-done/)
    await expect(form.locator('.success-title')).toHaveText('Pronto! A Evo vai te chamar no WhatsApp.')
  })

  test('sem consentimento: erro inline e nada é enviado', async ({ page }) => {
    const form = await fill(page, '14991120002')
    await form.locator('#f-consent').uncheck()
    let called = false
    page.on('request', (r) => r.url().includes('/api/lead') && (called = true))
    await form.locator('.submit-btn').click()
    await expect(form.locator('#f-consent-err')).toContainText('Marque a caixa')
    expect(called).toBe(false)
  })

  test('erro de campo do servidor aparece inline', async ({ page }) => {
    await page.route('**/api/lead', (r) =>
      r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'validation', fields: { message: 'Escreva sem links nem código HTML.' } }) }),
    )
    const form = await fill(page, '14991120003')
    await form.locator('.submit-btn').click()
    await expect(form.locator('#f-msg-err')).toHaveText('Escreva sem links nem código HTML.')
    await expect(form).not.toHaveClass(/is-done/)
  })

  test('servidor fora (502): mensagem de erro com link do WhatsApp', async ({ page }) => {
    await page.route('**/api/lead', (r) => r.fulfill({ status: 502, contentType: 'application/json', body: '{"ok":false,"error":"unavailable"}' }))
    const form = await fill(page, '14991120004')
    await form.locator('.submit-btn').click()
    const err = form.locator('#form-err')
    await expect(err).toContainText('Não foi possível enviar agora. Tente de novo ou fale pelo WhatsApp.')
    await expect(err.locator('a')).toHaveAttribute('href', /^https:\/\/wa\.me\/5514991121573/)
    await expect(form).not.toHaveClass(/is-done/)
  })
})

test('com animação: check de partículas só depois do 200', async ({ page }) => {
  const form = await fill(page, '14991120005')
  const [res] = await Promise.all([page.waitForResponse('**/api/lead'), form.locator('.submit-btn').click()])
  expect(res.status()).toBe(200)
  await expect(form).toHaveClass(/is-done/, { timeout: 15_000 })
})

test('/privacidade explica os dados e traz o e-mail da empresa', async ({ page }) => {
  await page.goto('/privacidade/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Política de Privacidade')
  await expect(page.locator('a[href="mailto:evo.com.br@gmail.com"]')).toBeVisible()
})
