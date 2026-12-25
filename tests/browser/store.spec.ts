import { test, expect, type Page } from '@playwright/test'
async function login(page: Page, role: string) {
  page.on('pageerror', (e) => console.error('UI:', e.message))
  page.on('response', (res) => {
    if (res.status() >= 400) console.error(res.status(), res.url())
  })
  await page.goto('/login')
  await page.getByRole('button', { name: role, exact: true }).click()
  await page.getByRole('button', { name: 'Masuk', exact: true }).click()
  await expect(page.locator('header')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}
async function register(page: Page) {
  await expect(page.locator('h1').first()).toBeVisible()
  if (await page.getByRole('button', { name: 'Buka shift' }).count()) {
    await page.getByLabel('Modal awal').fill('100000')
    await page.getByRole('button', { name: 'Buka shift' }).click()
  }
  await expect(page.locator('.product').first()).toBeVisible()
}
test('two offline receipts survive reload, reconnect once, and reach the owner report', async ({
  page,
  context,
  browser,
}) => {
  await login(page, 'Kasir')
  await register(page)
  const card = page.locator('.product').first()
  const stock = Number((await card.locator('.muted').innerText()).split(' ')[1])
  const owner = await browser.newPage({ baseURL: 'http://localhost:8000' })
  await login(owner, 'Pemilik')
  await expect(owner.locator('.metric').first()).toBeVisible()
  const before = await owner.evaluate(
    async () => (await (await fetch('/api/reports?days=14')).json()).current.orders,
  )
  await page.waitForFunction(async () => !!(await caches.match('/')))
  await context.setOffline(true)
  await expect(page.locator('.sync')).toContainText('Offline')
  const ids: string[] = []
  for (let i = 1; i <= 2; i++) {
    await card.click()
    await page.getByRole('button', { name: /Bayar/ }).click()
    await page.getByRole('button', { name: i === 1 ? 'Uang pas' : 'QRIS simulasi' }).click()
    await page.getByRole('button', { name: 'Selesaikan transaksi' }).click()
    await expect(page.locator('dialog')).toContainText('Penjualan dicatat')
    ids.push((await page.locator('dialog .bill p').innerText()).split('#')[1].slice(0, 8))
    await page.getByRole('button', { name: 'Transaksi baru' }).click()
    await expect(page.locator('.sync')).toContainText('Offline · ' + i)
  }
  await page.reload()
  await expect(card.locator('.muted')).toHaveText('Stok ' + (stock - 2))
  await expect(page.locator('.sync')).toContainText('Offline · 2')
  await context.setOffline(false)
  await expect(page.locator('.sync')).toHaveText('Online')
  await owner.goto('/#report')
  await expect(owner.locator('.metric').nth(2).locator('strong')).toHaveText(
    (before + 2).toLocaleString('id-ID'),
  )
  const row = owner
    .locator('tr')
    .filter({ hasText: 'Teh Melati 350 ml' })
    .filter({ hasText: 'Melati Raya' })
  await expect(row.locator('td').last()).toHaveText(String(stock - 2))
  const data = await owner.evaluate(
    async () =>
      (await (await fetch('/api/reports?days=14')).json()).recent as Array<{ uuid: string }>,
  )
  for (const id of ids) expect(data.filter((s) => s.uuid.startsWith(id))).toHaveLength(1)
  await page.goto('/#shift')
  await page.getByLabel('Kas aktual').fill('104000')
  await page.getByRole('button', { name: 'Tutup shift' }).click()
  await expect(page.getByRole('button', { name: 'Buka shift' })).toBeVisible()
  await owner.close()
})
for (const role of ['Pemilik', 'Kepala cabang', 'Kasir']) {
  test('responsive views for ' + role, async ({ page }) => {
    await login(page, role)
    if (role === 'Kasir') await register(page)
    const views =
      role === 'Pemilik'
        ? ['dashboard', 'report', 'users', 'ledger', 'stock', 'shift', 'history']
        : role === 'Kasir'
          ? ['pos', 'history', 'shift']
          : ['dashboard', 'stock', 'ledger', 'history', 'shift']
    for (const width of [1440, 375]) {
      await page.setViewportSize({ width, height: width === 375 ? 812 : 900 })
      for (const view of views) {
        await page.goto('/#' + view)
        await expect(page.locator('aside .chosen')).toHaveAttribute('href', '#' + view)
        await expect(page.locator('.content h1').first()).toBeVisible()
        await expect(page.getByText('Memuat data…')).toHaveCount(0)
        await expect(page.locator('[role=alert]')).toHaveCount(0)
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          width,
        )
        if (view === 'pos') {
          expect(
            await page
              .locator('.chips button')
              .evaluateAll((buttons) => buttons.every((b) => b.scrollWidth <= b.clientWidth + 1)),
          ).toBeTruthy()
        }
        if (view === views[0]) {
          await page.waitForTimeout(500)
          await page.screenshot({
            path: 'docs/images/' + view + '-' + role.split(' ')[0] + '-' + width + '.png',
          })
        }
      }
    }
    if (role === 'Pemilik') {
      await page.setViewportSize({ width: 1600, height: 900 })
      await page.goto('/#dashboard')
      await expect(page.locator('.chart svg').first()).toBeVisible()
      await page.waitForTimeout(500)
      await page.screenshot({ path: 'docs/images/portfolio.png' })
      const download = page.waitForEvent('download', { timeout: 80000 })
      await page.getByRole('button', { name: 'Ekspor CSV' }).click()
      expect((await download).suggestedFilename()).toMatch(/penjualan-.*csv/)
    }
    if (role === 'Kasir') {
      await page.getByLabel('Kas aktual').fill('100000')
      await page.getByRole('button', { name: 'Tutup shift' }).click()
      await expect(page.getByRole('button', { name: 'Buka shift' })).toBeVisible()
    }
  })
}
