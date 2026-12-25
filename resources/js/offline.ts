import { api, db, type Receipt, type Catalog } from './core'
export async function prepareOffline() {
  if (!('serviceWorker' in navigator) || !navigator.onLine) return
  await navigator.serviceWorker.ready
  const cache = await caches.open('warung-assets-1')
  const assets = performance
    .getEntriesByType('resource')
    .map((r) => r.name)
    .filter((n) => n.startsWith(location.origin + '/build/'))
  const links = Array.from(
    document.querySelectorAll<HTMLLinkElement>('link[rel="modulepreload"],link[rel="stylesheet"]'),
  ).map((link) => link.href)
  await cache.addAll([...new Set([...assets, ...links, location.origin + '/mark.svg'])])
  const page = await fetch('/')
  if (page.ok && !page.redirected) await (await caches.open('warung-cashier')).put('/', page)
}
export async function enqueue(key: string, sale: Receipt) {
  await db.transaction('rw', db.outbox, db.catalog, async () => {
    await db.outbox.add({ ...sale, key })
    const cached = await db.catalog.get(key)
    if (cached) await db.catalog.put({ ...reduceStock(cached, sale), key })
  })
}
export function reduceStock(catalog: Catalog, sale: Receipt) {
  return {
    ...catalog,
    products: catalog.products.map((p) => ({
      ...p,
      stock: p.stock - (sale.items.find((i) => i.product_id === p.id)?.qty ?? 0),
    })),
  }
}
export async function sync(key: string) {
  const queue = await db.outbox.where({ key }).sortBy('sold_at')
  let review = false
  for (const sale of queue) {
    const result = await api<{ review: boolean }>('/api/sales/sync', sale)
    await db.outbox.delete(sale.uuid)
    review ||= result.review
  }
  return { review, count: queue.length }
}
