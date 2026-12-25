import { useState, useEffect, useRef } from 'react'
import {
  Search,
  Minus,
  Plus,
  ShoppingBag,
  Banknote,
  QrCode,
  ArrowRight,
  ScanBarcode,
  Trash2,
} from 'lucide-react'
import {
  Empty,
  Field,
  Modal,
  rupiah,
  errorText,
  type Product,
  type Shared,
  type Catalog,
  type Receipt,
} from './core'
import { enqueue, reduceStock } from './offline'
import { Shifts } from './Manage'
import { Awning, Count, calm, gsap, toss } from './motion'
import { ReceiptModal, type Slip } from './Receipt'
import { Qr } from './Settings'

export function Pack({ p }: { p: Product }) {
  const palette = [
    '#e8590c',
    '#1c74bb',
    '#d3281c',
    '#7a3fa0',
    '#e2a100',
    '#128a78',
    '#d9407f',
    '#3d8f2f',
  ]
  const color = palette[(p.id - 1) % palette.length]
  const bottle = p.category_id === 1 || p.category_id === 5
  return (
    <div className="pack" style={{ backgroundColor: color + '24' }}>
      <svg viewBox="0 0 110 86" aria-hidden="true">
        <ellipse cx="57" cy="76" rx="26" ry="4" fill="#172419" opacity=".12" />
        <g transform={'rotate(' + (p.id % 2 ? 7 : -7) + ' 55 46)'}>
          {bottle ? (
            <>
              <path
                d="M48 12H62V21Q62 25 70 30L72 36V69Q72 76 65 76H45Q38 76 38 69V36L40 30Q48 25 48 21Z"
                fill={color}
              />
              <rect x="46" y="7" width="18" height="9" rx="2" fill={color} />
              <path d="M40 36H70V63H40Z" fill="#ffffff" />
              <path
                d="M45 30V67"
                stroke="white"
                strokeWidth="4"
                opacity=".26"
                strokeLinecap="round"
              />
            </>
          ) : (
            <>
              <path d="M29 14H81L78 22Q85 47 78 66L81 75H29L32 66Q25 47 32 22Z" fill={color} />
              <path d="M32 19H78M32 70H78" stroke="#fff" opacity=".5" strokeDasharray="2 1" />
              <path d="M29 38Q52 23 81 37V56Q45 47 29 62Z" fill="#ffffff" />
              <path d="M37 23L35 65" stroke="white" opacity=".2" strokeWidth="5" />
            </>
          )}
          <circle cx="55" cy={bottle ? 49 : 43} r="9" fill={color} />
          <path
            d={bottle ? 'M50 47l3 6 3-6 3 6 2-7' : 'M50 41l3 6 3-6 3 6 2-7'}
            fill="none"
            stroke="white"
            strokeWidth="2"
          />
        </g>
      </svg>
    </div>
  )
}
export default function Register(
  props: Shared & {
    pending: number
    online: boolean
    deviceKey: string
    local: (v: Catalog) => void
    flush: () => Promise<void>
  },
) {
  const { catalog, deviceKey, local, flush, notify, online, pending } = props
  const shift = catalog.shifts.find((s) => !s.closed_at)
  const [cart, setCart] = useState<Record<number, number>>({}),
    [search, setSearch] = useState(''),
    [cat, setCat] = useState(0),
    [basket, setBasket] = useState(false),
    [pay, setPay] = useState(false),
    [method, setMethod] = useState<'cash' | 'qris'>('cash'),
    [cash, setCash] = useState(''),
    [receipt, setReceipt] = useState<Slip>(),
    [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const bag = useRef<HTMLElement>(null),
    bar = useRef<HTMLButtonElement>(null)
  const items = catalog.products.filter((p) => cart[p.id] > 0)
  const total = items.reduce((sum, p) => sum + p.price * cart[p.id], 0)
  const count = items.reduce((sum, p) => sum + cart[p.id], 0)
  const paid = method === 'cash' ? +cash : total
  const list = catalog.products.filter(
    (p) =>
      (!cat || p.category_id === cat) &&
      (p.name + ' ' + p.barcode).toLowerCase().includes(search.toLowerCase()),
  )
  const add = (p: Product, n = 1) =>
    setCart((old) => ({
      ...old,
      [p.id]: Math.max(0, Math.min(999, p.stock, (old[p.id] || 0) + n)),
    }))
  /** Adds one and throws the picture into the basket that is on screen. */
  const pick = (p: Product) => {
    if (p.stock <= (cart[p.id] || 0)) return
    const picture = document.querySelector(`[data-product="${p.id}"] .pack`)
    toss(picture, bag.current?.offsetWidth ? bag.current : bar.current)
    if (picture && !calm())
      gsap.fromTo(
        picture,
        { scale: 0.86 },
        { scale: 1, duration: 0.5, ease: 'elastic.out(1,.4)', clearProps: 'scale' },
      )
    add(p)
  }
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault()
        input.current?.focus()
      }
      if (e.key === 'F9' && total && !pay) {
        e.preventDefault()
        setPay(true)
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [total, pay])
  if (!shift) return <Shifts {...props} />
  async function checkout() {
    if (!shift || busy || !total || paid < total) return
    setBusy(true)
    try {
      const sale: Receipt = {
        uuid: crypto.randomUUID(),
        shift_id: shift.id,
        method,
        paid,
        sold_at: new Date().toISOString(),
        items: items.map((p) => ({ product_id: p.id, price_id: p.price_id, qty: cart[p.id] })),
      }
      await enqueue(deviceKey, sale)
      local(reduceStock(catalog, sale))
      setReceipt({
        id: sale.uuid.slice(0, 8),
        at: new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }),
        lines: items.map((p) => ({ name: p.name, qty: cart[p.id], price: p.price })),
        total,
        paid,
        change: paid - total,
        method,
      })
      setCart({})
      setPay(false)
      setBasket(false)
      setCash('')
      setMethod('cash')
      void flush()
    } catch (e) {
      notify(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="register">
      <section>
        <div className="heading">
          <div>
            <h1>Kasir</h1>
            <p>
              Shift #{shift.id} · {props.user.name}
            </p>
          </div>
          <button onClick={() => props.go('shift')}>Kelola shift</button>
        </div>
        <div className="finder">
          <Search />
          <input
            aria-label="Cari produk"
            autoFocus
            ref={input}
            value={search}
            placeholder="Cari atau pindai barcode · F2"
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                const p = catalog.products.find((p) => p.barcode === search) || list[0]
                if (p && p.stock > 0) {
                  pick(p)
                  setSearch('')
                }
              }
            }}
          />
          <ScanBarcode />
        </div>
        <div className="chips">
          {[{ id: 0, name: 'Semua' }, ...catalog.categories].map((c) => (
            <button
              key={c.id}
              className={cat === c.id ? 'selected' : ''}
              onClick={() => setCat(c.id)}
            >
              {c.name}
            </button>
          ))}
        </div>
        <div className="products">
          {list.map((p) => (
            <button
              key={p.id}
              data-product={p.id}
              className="product"
              onClick={() => pick(p)}
              disabled={p.stock <= (cart[p.id] || 0)}
            >
              <Pack p={p} />
              <b>{p.name}</b>
              <span className="muted">{p.stock > 0 ? 'Stok ' + p.stock : 'Habis'}</span>
              <div className="row">
                {rupiah(p.price)}
                <Plus />
              </div>
            </button>
          ))}
        </div>
        {!list.length && <Empty>Produk tidak ditemukan</Empty>}
      </section>
      {basket && <button className="veil" aria-label="Kembali" onClick={() => setBasket(false)} />}
      <article ref={bag} className={'basket ' + (basket ? 'shown' : '')}>
        <Awning />
        <div className="row">
          <h2>Keranjang ({count})</h2>
          <button className="icon" aria-label="Kosongkan keranjang" onClick={() => setCart({})}>
            <Trash2 />
          </button>
        </div>
        <div className="grow overflow-y-auto">
          {items.map((p) => (
            <div className="cartline" key={p.id}>
              <b>{p.name}</b>
              <div className="row mt-2">
                <div className="flex items-center gap-3">
                  <button aria-label="Kurangi" onClick={() => add(p, -1)}>
                    <Minus />
                  </button>
                  {cart[p.id]}
                  <button
                    aria-label="Tambah"
                    onClick={() => add(p)}
                    disabled={cart[p.id] >= p.stock}
                  >
                    <Plus />
                  </button>
                </div>
                {rupiah(p.price * cart[p.id])}
              </div>
            </div>
          ))}
          {!total && <Empty>Pilih produk atau pindai barcode</Empty>}
        </div>
        <div className="row my-4">
          Total
          <h2>
            <Count value={total} show={rupiah} />
          </h2>
        </div>
        <button className="primary w-full" disabled={!total} onClick={() => setPay(true)}>
          Bayar · F9 <ArrowRight />
        </button>
        <button className="back mt-2" onClick={() => setBasket(false)}>
          Kembali ke produk
        </button>
      </article>
      <button ref={bar} className="mobileCart primary" onClick={() => setBasket(true)}>
        <ShoppingBag />
        {count} item · {rupiah(total)} <ArrowRight />
      </button>
      {pay && (
        <Modal title="Pembayaran" close={() => setPay(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void checkout()
            }}
          >
            <div className="bill">
              <small>TOTAL BELANJA</small>
              <h1>{rupiah(total)}</h1>
            </div>
            <div className="actions my-4">
              <button
                className={method === 'cash' ? 'selected grow' : 'grow'}
                type="button"
                onClick={() => setMethod('cash')}
              >
                <Banknote />
                Tunai
              </button>
              <button
                className={method === 'qris' ? 'selected grow' : 'grow'}
                type="button"
                disabled={!props.store.qris}
                onClick={() => setMethod('qris')}
              >
                <QrCode />
                QRIS
              </button>
            </div>
            {!props.store.qris && (
              <p className="muted mb-4">
                QRIS aktif setelah pemilik mengunggah kodenya di halaman Toko.
              </p>
            )}
            {method === 'cash' ? (
              <>
                <Field label="Uang diterima (Rp)">
                  <input
                    autoFocus
                    type="number"
                    required
                    min={total}
                    max={9999999999999}
                    value={cash}
                    onChange={(e) => setCash(e.target.value)}
                  />
                </Field>
                <div className="flex flex-wrap gap-2">
                  {[...new Set([total, 10000, 20000, 50000, 100000].filter((n) => n >= total))].map(
                    (n) => (
                      <button type="button" key={n} onClick={() => setCash(String(n))}>
                        {n === total ? 'Uang pas' : rupiah(n)}
                      </button>
                    ),
                  )}
                </div>
                <div className="row my-5">
                  Kembalian<b>{rupiah(Math.max(paid - total, 0))}</b>
                </div>
              </>
            ) : (
              <div className="text-center mb-4">
                <Qr text={props.store.qris!} />
                <p className="muted mt-3">
                  Pembeli memindai kode dan mengetik {rupiah(total)}. Periksa uang masuk di aplikasi
                  bank sebelum menyelesaikan.
                </p>
              </div>
            )}
            <button className="primary w-full" disabled={busy || paid < total}>
              {method === 'cash' ? 'Selesaikan transaksi' : 'Uang sudah masuk'}
            </button>
          </form>
        </Modal>
      )}
      {receipt && (
        <ReceiptModal
          slip={receipt}
          store={props.store.name}
          branch={props.branches.find((b) => b.id === props.branch)?.name ?? ''}
          cashier={props.user.name}
          online={online}
          close={() => {
            setReceipt(undefined)
            input.current?.focus()
          }}
        />
      )}
      {pending > 0 && <span className="sr-only">{pending} menunggu</span>}
    </div>
  )
}
