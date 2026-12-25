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
  Menu,
  X,
  RefreshCw,
  CloudOff,
  CloudCheck,
  ArrowRight,
  Eye,
  EyeOff,
  ShoppingBasket,
  CircleAlert,
  Package,
} from 'lucide-react'
import {
  api,
  db,
  roles,
  initials,
  errorText,
  Brand,
  Field,
  Loading,
  type Catalog,
  type Props,
  type Shared,
} from './core'
import { prepareOffline, sync } from './offline'
import Register from './Register'
import { Stock, History, Staff, Shifts, Ledger } from './Manage'
import '@fontsource-variable/plus-jakarta-sans'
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
] as const
function Login({ demo }: { demo: string | null }) {
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [show, setShow] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  async function login() {
    setBusy(true)
    try {
      await api('/login', { email, password })
      if ('caches' in window) await caches.delete('warung-cashier')
      location.assign('/')
    } catch (e) {
      setError(errorText(e))
      setBusy(false)
    }
  }
  return (
    <main className="login">
      <section className="splash">
        <Brand />
        <div>
          <div className="stamp">BUKU DAGANG DIGITAL</div>
          <h1>
            Warung buka.
            <br />
            <em>Internet putus?</em>
            <br />
            Tetap jalan.
          </h1>
          <p>Catat penjualan, jaga stok, dan pantau setiap cabang dalam satu tempat.</p>
        </div>
        <div className="flex gap-3 items-center">
          <CloudCheck /> Sinkron otomatis saat kembali online
        </div>
        <Shop className="watermark" strokeWidth={0.7} />
      </section>
      <section className="entry">
        <div>
          <div className="lg:hidden mb-10">
            <Brand />
          </div>
          <h1>Selamat datang</h1>
          <p className="muted mt-2 mb-8">Masuk ke ruang kerja Warung POS.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void login()
            }}
          >
            <Field label="Email">
              <input
                type="email"
                value={email}
                placeholder="nama@warung.test"
                autoComplete="username"
                required
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <Field label="Kata sandi">
              <div className="relative">
                <input
                  type={show ? 'text' : 'password'}
                  value={password}
                  autoComplete="current-password"
                  placeholder="Kata sandi Anda"
                  required
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="peek"
                  aria-label="Tampilkan kata sandi"
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff /> : <Eye />}
                </button>
              </div>
            </Field>
            {error && <p role="alert">{error}</p>}
            <button className="primary w-full mt-2" disabled={busy}>
              {busy ? 'Memeriksa…' : 'Masuk'} <ArrowRight />
            </button>
          </form>
          {demo && (
            <div className="demo">
              <small>ISI DENGAN AKUN DEMO</small>
              <div className="flex gap-2 mt-3">
                {['pemilik', 'kepala', 'kasir'].map((k, i) => (
                  <button
                    key={k}
                    onClick={() => {
                      setEmail(k + '@warung.test')
                      setPassword(demo)
                    }}
                  >
                    {['Pemilik', 'Kepala cabang', 'Kasir'][i]}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  )
}
function Store({ user, branches }: Props) {
  const cashier = user.role === 'cashier',
    owner = user.role === 'owner'
  const tabs = nav.filter((n) => n[3].includes(user.role[0]))
  const current = () => tabs.find((n) => n[0] === location.hash.slice(1)) ?? tabs[0]
  const [tab, setTab] = useState(current),
    [branch, setBranch] = useState(user.branch_id || branches[0].id)
  const [all, setAll] = useState(owner),
    [dark, setDark] = useState(localStorage.theme === 'dark'),
    [menu, setMenu] = useState(false)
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
    setMenu(false)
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
    shift: Shifts,
    pos: Register,
  }
  const Page = pages[tab[0]]
  const aggregate = owner && ['dashboard', 'report'].includes(tab[0])
  const props = catalog
    ? ({ user, branches, branch, catalog, refresh, notify, go } satisfies Shared)
    : null
  return (
    <div className="shell">
      {menu && <button className="veil" aria-label="Tutup menu" onClick={() => setMenu(false)} />}
      <aside className={menu ? 'open' : ''}>
        <Brand />
        <button
          className="mobile icon absolute right-3 top-5"
          aria-label="Tutup"
          onClick={() => setMenu(false)}
        >
          <X />
        </button>
        <small>RUANG KERJA</small>
        {tabs.map(([id, label, Icon]) => (
          <a
            key={id}
            href={'#' + id}
            onClick={() => setMenu(false)}
            className={tab[0] === id ? 'chosen' : ''}
          >
            <Icon />
            {label}
            {id === 'stock' && !(aggregate && all) && catalog && (
              <span className="count">
                {catalog.products.filter((p) => p.stock <= p.minimum).length}
              </span>
            )}
          </a>
        ))}
        <div className="grow" />
        <div className="identity">
          <div className="avatar">{initials(user.name)}</div>
          <div>
            <strong>{user.name}</strong>
            <p>{roles[user.role]}</p>
          </div>
          <button className="icon" title="Keluar" aria-label="Keluar" onClick={logout}>
            <LogOut />
          </button>
        </div>
      </aside>
      <main className="work">
        <header>
          <button className="mobile icon" aria-label="Menu" onClick={() => setMenu(true)}>
            <Menu />
          </button>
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
        </header>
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
  resolve: (name) => (name === 'Login' ? Login : Store),
  setup({ el, App, props }) {
    createRoot(el!).render(<App {...props} />)
  },
})
