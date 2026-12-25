import { test, expect, type Page } from '@playwright/test'
import QRCode from 'qrcode'

// The store must be filled with sample data and the same SAMPLE_PASSWORD.
const password = process.env.SAMPLE_PASSWORD ?? ''
const accounts: Record<string, string> = {
  Pemilik: 'pemilik@example.com',
  'Kepala cabang': 'kepala@example.com',
  Kasir: 'kasir@example.com',
}
/** A made-up QRIS code with a correct checksum. It belongs to nobody, so nobody can pay to it. */
function qris() {
  const text =
    '00020101021126490014COM.EXAMPLE.WWW011800000000000000000051440014ID.CO.QRIS.WWW0215ID000000000000053033605802ID5914WARUNG BU NARA6007BANDUNG6304'
  let crc = 0xffff
  for (const char of text) {
    crc ^= char.charCodeAt(0) << 8
    for (let i = 0; i < 8; i++)
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
  }
  return text + crc.toString(16).toUpperCase().padStart(4, '0')
}
async function login(page: Page, role: string) {
  page.on('pageerror', (e) => console.error('UI:', e.message))
  page.on('response', (res) => {
    if (res.status() >= 400) console.error(res.status(), res.url())
  })
  await page.goto('/login')
  await page.getByLabel('Email').fill(accounts[role])
  await page.getByLabel('Kata sandi', { exact: true }).fill(password)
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
  baseURL,
}) => {
  const owner = await browser.newPage({ baseURL })
  await login(owner, 'Pemilik')
  await owner.goto('/#store')
  await owner.getByLabel('Gambar QRIS', { exact: true }).setInputFiles({
    name: 'qris.png',
    mimeType: 'image/png',
    buffer: await QRCode.toBuffer(qris(), { width: 600 }),
  })
  await expect(owner.getByRole('img', { name: 'Kode QRIS toko' })).toBeVisible()
  await owner.getByRole('button', { name: 'Simpan toko' }).click()
  await expect(owner.locator('.toast')).toHaveText('Pengaturan toko disimpan')
  await login(page, 'Kasir')
  await register(page)
  const card = page.locator('.product').first()
  const stock = Number((await card.locator('.muted').innerText()).split(' ')[1])
  await owner.goto('/#dashboard')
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
    await page.getByRole('button', { name: i === 1 ? 'Uang pas' : 'QRIS' }).click()
    await page.getByRole('button', { name: /Selesaikan transaksi|Uang sudah masuk/ }).click()
    await expect(page.locator('dialog')).toContainText('Penjualan dicatat')
    ids.push((await page.locator('.slip').innerText()).split('#')[1].slice(0, 8))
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
          await page.waitForTimeout(1500)
          await page.screenshot({
            path: 'docs/images/' + view + '-' + role.split(' ')[0] + '-' + width + '.png',
          })
        }
      }
    }
    if (role === 'Pemilik') {
      await page.goto('/#dashboard')
      await expect(page.locator('.chart svg').first()).toBeVisible()
      const download = page.waitForEvent('download', { timeout: 80000 })
      await page.getByRole('button', { name: 'Ekspor CSV' }).click()
      expect((await download).suggestedFilename()).toMatch(/penjualan-.*csv/)
    }
    if (role === 'Kasir') {
      await page.setViewportSize({ width: 1600, height: 900 })
      await page.goto('/#pos')
      for (const name of [/Kopi Susu/, /Susu Stroberi/, /Air Kelapa/, /Air Kelapa/])
        await page.locator('.product', { hasText: name }).click()
      await page.waitForTimeout(1500)
      await page.screenshot({ path: 'docs/images/portfolio.png' })
      await page.goto('/#shift')
      await page.getByLabel('Kas aktual').fill('100000')
      await page.getByRole('button', { name: 'Tutup shift' }).click()
      await expect(page.getByRole('button', { name: 'Buka shift' })).toBeVisible()
    }
  })
}
