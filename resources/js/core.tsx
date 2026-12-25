import { useEffect, useRef, type ReactNode } from 'react'
import Dexie, { type Table } from 'dexie'
import { X, PackageOpen, LoaderCircle } from 'lucide-react'
export type Named = { id: number; name: string }
export type User = Named & { role: 'owner' | 'manager' | 'cashier'; branch_id: number | null }
export type Product = Named & {
  barcode: string
  category_id: number
  category: string
  price: number
  cost: number
  price_id: number
  stock: number
  minimum: number
  active: number
}
export type Shift = Named & {
  opened_at: string
  closed_at: string | null
  opening: number
  closing: number
  difference: number
  cash: string
}
export type Catalog = { products: Product[]; shifts: Shift[]; categories: Named[] }
export type Receipt = {
  uuid: string
  shift_id: number
  sold_at: string
  method: 'cash' | 'qris'
  paid: number
  items: { product_id: number; qty: number; price_id: number }[]
}
export type Sale = Named & {
  uuid: string
  total: number
  method: string
  sold_at: string
  needs_review: number
}
export type Props = { user: User; branches: Named[] }
export type Shared = Props & {
  branch: number
  catalog: Catalog
  refresh: () => Promise<void>
  notify: (msg: string) => void
  go: (tab: string) => void
}
export const rupiah = (n: number) => 'Rp' + Number(n).toLocaleString('id-ID')
export const date = (v: string) =>
  new Date(v.replace(' ', 'T')).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
export const roles = { cashier: 'Kasir', owner: 'Pemilik', manager: 'Kepala cabang' }
export const db = new Dexie('warung-pos') as Dexie & {
  catalog: Table<Catalog & { key: string }, string>
  outbox: Table<Receipt & { key: string }, string>
}
db.version(1).stores({ catalog: 'key', outbox: 'uuid,key' })
export async function api<T = unknown>(path: string, data?: object): Promise<T> {
  const res = await fetch(path, {
    method: data ? 'POST' : 'GET',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-CSRF-TOKEN': document.querySelector<HTMLMetaElement>('meta[name=csrf-token]')!.content,
    },
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(path.startsWith('/api/reports') ? 60000 : 30000),
  })
  if (!res.ok) {
    const message = (await res.json().catch(() => ({}))).message
    if ([401, 419].includes(res.status)) {
      location.assign('/login')
      throw Error('Sesi berakhir. Silakan masuk kembali.')
    }
    throw Error(
      res.status === 429
        ? 'Terlalu banyak percobaan. Coba lagi sebentar.'
        : res.status >= 500
          ? 'Server bermasalah. Coba lagi sebentar.'
          : message || 'Permintaan gagal.',
    )
  }
  return res.json()
}
export const errorText = (e: unknown) =>
  e instanceof DOMException && ['AbortError', 'TimeoutError'].includes(e.name)
    ? 'Server belum merespons. Silakan coba lagi.'
    : e instanceof Error && !(e instanceof TypeError)
      ? e.message
      : 'Koneksi terputus. Periksa jaringan.'
export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} onCancel={close} aria-label={title}>
      <div className="flex justify-between items-center mb-5">
        <h2>{title}</h2>
        <button aria-label="Tutup" className="icon" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="empty">
      <PackageOpen />
      {children}
    </div>
  )
}
export function Loading() {
  return (
    <div role="status" className="empty">
      <LoaderCircle className="animate-spin" />
      Memuat data…
    </div>
  )
}
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      {label}
      {children}
    </label>
  )
}
export function Brand() {
  return (
    <div className="brand">
      <img src="/mark.svg" alt="" />
      Warung<span>POS</span>
    </div>
  )
}
export const initials = (s: string) =>
  s
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
