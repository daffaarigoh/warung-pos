import { createInertiaApp } from '@inertiajs/react'
import { createRoot } from 'react-dom/client'
import { lazy, Suspense, useState, useEffect, useCallback, useRef } from 'react'
import {
  LayoutDashboard,
  Store as Shop,
  Boxes,
  ArrowRightLeft,
  ReceiptText,
  ChartSpline,
  UsersRound,
  Clock3,
  LogOut,
  Moon,
  Sun,
  RefreshCw,
  CloudOff,
  CloudCheck,
  ShoppingBasket,
  CircleAlert,
  KeyRound,
  Store as StoreIcon,
  Package,
} from 'lucide-react'
import { api, db, roles, errorText, Loading, type Catalog, type Props, type Shared } from './core'
import { prepareOffline, sync } from './offline'
import Register from './Register'
import { Stock, History, Staff, Shifts, Ledger } from './Manage'
import { Login, Setup } from './Entry'
import { ChangePassword, Settings } from './Settings'
import { Awning, gsap, calm, useGSAP } from './motion'
import '@fontsource-variable/figtree'
import '@fontsource/lilita-one'
import '../css/app.css'
const Dashboard = lazy(() => import('./Dashboard'))
const nav = [
  ['dashboard', 'Ringkasan', LayoutDashboard, 'om'],
  ['pos', 'Kasir', ShoppingBasket, 'c'],
  ['history', 'Transaksi', ReceiptText, 'omc'],
  ['shift', 'Shift kas', Clock3, 'omc'],
  ['stock', 'Produk & stok', Boxes, 'om'],
  ['ledger', 'Kartu stok', ArrowRightLeft, 'om'],
  ['report', 'Laporan', ChartSpline, 'o'],
  ['users', 'Tim & cabang', UsersRound, 'o'],
  ['store', 'Toko', StoreIcon, 'o'],
] as const
function Store({ user, branches, store }: Props) {
  const cashier = user.role === 'cashier',
    owner = user.role === 'owner'
  const tabs = nav.filter((n) => n[3].includes(user.role[0]))
  const current = () => tabs.find((n) => n[0] === location.hash.slice(1)) ?? tabs[0]
  const [tab, setTab] = useState(current),
    [branch, setBranch] = useState(user.branch_id || branches[0].id)
  const [all, setAll] = useState(owner),
    [dark, setDark] = useState(localStorage.theme === 'dark'),
    [secret, setSecret] = useState(false)
  const [catalog, setCatalog] = useState<Catalog>(),
    [error, setError] = useState(''),
    [message, setMessage] = useState('')
  const [online, setOnline] = useState(navigator.onLine),
    [pending, setPending] = useState(0),
    [syncError, setSyncError] = useState(''),
    [sending, setSending] = useState(false)
  const key = user.id + ':' + branch
  const currentBranch = useRef(branch)
  currentBranch.current = branch
  const syncing = useRef(false)
  const timer = useRef(0)
  const notify = useCallback((msg: string) => {
    setMessage(msg)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMessage(''), 4200)
  }, [])
  const go = (name: string) => {
    location.hash = name
  }
  useEffect(() => {
    const handler = () => setTab(current())
    window.addEventListener('hashchange', handler)
    return () => window.removeEventListener('hashchange', handler)
  })
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.theme = dark ? 'dark' : 'light'
  }, [dark])
  const refresh = useCallback(async () => {
    setError('')
    try {
      const data = await api<Catalog>('/api/catalog?branch_id=' + branch)
      if (currentBranch.current !== branch) return
      if (cashier) {
        const waiting = await db.outbox.where({ key }).toArray()
        for (const sale of waiting)
          for (const item of sale.items) {
            const product = data.products.find((p) => p.id === item.product_id)
            if (product) product.stock -= item.qty
          }
        await db.catalog.put({ ...data, key })
      }
      setCatalog(data)
    } catch (e) {
      const cached = cashier ? await db.catalog.get(key) : null
      if (cached) setCatalog(cached)
      else setError(errorText(e))
    }
  }, [branch, cashier, key])
  const flush = useCallback(async () => {
    if (!cashier) return
    setPending(await db.outbox.where({ key }).count())
    if (syncing.current || !navigator.onLine) return
    syncing.current = true
    setSending(true)
    try {
      const result = await sync(key)
      setSyncError('')
      if (result.count) {
        await refresh()
        notify(result.review ? 'Terkirim · Stok perlu diperiksa' : 'Penjualan tersinkron')
      }
    } catch (e) {
      setSyncError(errorText(e))
    } finally {
      syncing.current = false
      setSending(false)
      setPending(await db.outbox.where({ key }).count())
    }
  }, [cashier, key, notify, refresh])
  useEffect(() => {
    setCatalog(undefined)
    void refresh()
  }, [refresh])
  useEffect(() => {
    const update = () => {
      setOnline(navigator.onLine)
      if (navigator.onLine) void flush()
    }
    const interval = setInterval(() => {
      if (navigator.onLine) void flush()
    }, 15000)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    void flush()
    if (cashier)
      void prepareOffline().catch(() =>
        notify('Muat ulang saat online untuk menyiapkan mode offline.'),
      )
    return () => {
      clearInterval(interval)
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [cashier, flush, notify])
  async function logout() {
    try {
      if (!navigator.onLine || pending || sending)
        return notify('Sambungkan internet dan selesaikan sinkronisasi dahulu.')
      if ('caches' in window) await caches.delete('warung-cashier')
      await db.catalog.delete(key)
      await api('/logout', {})
      location.assign('/login')
    } catch (e) {
      notify(errorText(e))
    }
  }
  const pages = {
    dashboard: owner ? Dashboard : Stock,
    report: Dashboard,
    history: History,
    stock: Stock,
    ledger: Ledger,
    users: Staff,
    store: Settings,
    shift: Shifts,
    pos: Register,
  }
  const Page = pages[tab[0]]
  const thin = catalog?.products.filter((p) => p.active !== 0 && p.stock <= p.minimum).length ?? 0
  const rail = useRef<HTMLElement>(null)
  useGSAP(
    () => {
      const chosen = rail.current?.querySelector('.chosen')
      chosen?.scrollIntoView({ block: 'nearest', inline: 'center' })
      if (chosen && !calm())
        gsap.fromTo(
          chosen.querySelector('svg'),
          { rotation: -18, scale: 0.7 },
          { rotation: 0, scale: 1, duration: 0.6, ease: 'elastic.out(1.2,.4)' },
        )
    },
    { dependencies: [tab] },
  )
  const aggregate = owner && ['dashboard', 'report'].includes(tab[0])
  const props = catalog
    ? ({ user, branches, store, branch, catalog, refresh, notify, go } satisfies Shared)
    : null
  return (
    <div className="shell">
      <aside ref={rail}>
        <a href="#" className="brand" aria-label={store.name}>
          <img src="/mark.svg" alt="" />
        </a>
        <nav aria-label="Utama">
          {tabs.map(([id, label, Icon]) => (
            <a key={id} href={'#' + id} className={tab[0] === id ? 'chosen' : ''}>
              <Icon />
              {label}
              {id === 'stock' && !(aggregate && all) && thin > 0 && (
                <span className="count">{thin}</span>
              )}
            </a>
          ))}
        </nav>
      </aside>
      <main className="work">
        <header>
          <strong className="shopname">{store.name}</strong>
          <div className="branch">
            <Shop />
            {owner ? (
              <select
                aria-label="Cabang"
                value={aggregate && all ? 0 : branch}
                onChange={(e) => {
                  const id = +e.target.value
                  setAll(!id)
                  if (id) setBranch(id)
                }}
              >
                {aggregate && <option value="0">Semua cabang</option>}
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            ) : (
              branches.find((b) => b.id === branch)?.name
            )}
          </div>
          <div className="grow" />
          <button
            className={'sync ' + (!online || pending || syncError ? 'warn' : '')}
            onClick={() => void flush()}
            aria-label="Sinkronisasi"
          >
            {!online ? (
              <CloudOff />
            ) : sending ? (
              <RefreshCw className="animate-spin" />
            ) : (
              <CloudCheck />
            )}
            {!online ? 'Offline' : syncError ? 'Coba lagi' : pending ? 'Mengirim' : 'Online'}
            {pending > 0 && ' · ' + pending}
          </button>
          <button className="icon" aria-label="Ganti tema" onClick={() => setDark(!dark)}>
            {dark ? <Sun /> : <Moon />}
          </button>
          <div className="identity">
            <strong>{user.name}</strong>
            <p>{roles[user.role]}</p>
          </div>
          <button className="icon" aria-label="Ganti kata sandi" onClick={() => setSecret(true)}>
            <KeyRound />
          </button>
          <button className="icon" aria-label="Keluar" onClick={logout}>
            <LogOut />
          </button>
        </header>
        <Awning />
        <div className="content">
          {syncError && (
            <div role="alert">
              <CircleAlert />
              {syncError} Data disimpan di perangkat ini.
            </div>
          )}
          {error ? (
            <div className="empty">
              <Package />
              {error}
              <button onClick={refresh}>Coba lagi</button>
            </div>
          ) : props ? (
            <Suspense fallback={<Loading />}>
              <Page
                key={tab[0] + branch + all}
                {...props}
                overview={tab[0] === 'dashboard'}
                scope={aggregate && all ? 0 : branch}
                deviceKey={key}
                pending={pending}
                online={online}
                flush={flush}
                local={setCatalog}
              />
            </Suspense>
          ) : (
            <Loading />
          )}
        </div>
      </main>
      {secret && <ChangePassword close={() => setSecret(false)} notify={notify} />}
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </div>
  )
}
if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js')
void createInertiaApp({
  resolve: (name) => ({ Login, Setup, Store })[name]!,
  setup({ el, App, props }) {
    createRoot(el!).render(<App {...props} />)
  },
})
