import { useEffect, useState } from 'react'
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts'
import {
  ArrowDownRight,
  ArrowUpRight,
  Wallet,
  TrendingUp,
  Receipt,
  ShoppingBag,
  Download,
  ArrowRight,
  CalendarDays,
  TriangleAlert,
} from 'lucide-react'
import { api, Empty, Loading, rupiah, date, errorText, type Sale, type Shared } from './core'
type Metrics = { orders: number; revenue: number; profit: number }
type Report = {
  current: Metrics
  previous: Metrics
  chart: (Metrics & { day: string })[]
  branches: (Metrics & { name: string })[]
  best: { name: string; units: number; amount: number; id: number }[]
  recent: Sale[]
  stocks: { name: string; stock: number; branch: string; minimum: number; id: number }[]
  reviews: number
  end: string
}
const metrics = [
  ['Omzet', Wallet, (m: Metrics) => +m.revenue],
  ['Laba kotor', TrendingUp, (m: Metrics) => +m.profit],
  ['Transaksi', Receipt, (m: Metrics) => m.orders],
  ['Rata-rata belanja', ShoppingBag, (m: Metrics) => Math.round(+m.revenue / (m.orders || 1))],
] as const
export default function Dashboard({
  overview,
  scope,
  go,
  notify,
}: Shared & { overview: boolean; scope: number }) {
  const [days, setDays] = useState(14),
    [report, setReport] = useState<Report>(),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(false),
    [retry, setRetry] = useState(0)
  const filters = 'days=' + days + (scope ? '&branch_id=' + scope : '')
  useEffect(() => {
    let active = true
    setError('')
    setReport(undefined)
    api<Report>('/api/reports?' + filters)
      .then((r) => {
        if (active) setReport(r)
      })
      .catch((e) => {
        if (active) setError(errorText(e))
      })
    return () => {
      active = false
    }
  }, [filters, retry])
  async function download() {
    setLoading(true)
    try {
      const { id } = await api<{ id: number }>('/api/exports?' + filters, {})
      for (let i = 0; i < 60; i++) {
        await new Promise((done) => setTimeout(done, 1000))
        const { status } = await api<{ status: string }>('/api/exports/' + id)
        if (status === 'ready') {
          location.assign('/api/exports/' + id + '?file=1')
          return
        }
        if (status === 'failed') throw Error('Ekspor gagal. Silakan coba lagi.')
      }
      throw Error('Ekspor belum selesai. Periksa antrean Horizon.')
    } catch (e) {
      notify(errorText(e))
    } finally {
      setLoading(false)
    }
  }
  if (error)
    return (
      <div className="empty">
        {error}
        <button onClick={() => setRetry(retry + 1)}>Coba lagi</button>
      </div>
    )
  if (!report) return <Loading />
  const low = report.stocks.filter((p) => p.stock <= p.minimum)
  const chart = Array.from({ length: days }, (_, i) => {
    const d = new Date(report.end)
    d.setUTCDate(d.getUTCDate() + i - days + 1)
    const row = report.chart.find((r) => r.day === d.toISOString().slice(0, 10))
    return {
      day: d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' }),
      Omzet: Number(row?.revenue ?? 0),
      Laba: Number(row?.profit ?? 0),
    }
  })
  return (
    <>
      <div className="heading">
        <div>
          <h1>{overview ? 'Ringkasan usaha' : 'Laporan penjualan'}</h1>
          <p>
            {overview
              ? 'Pantau penjualan dan persediaan toko Anda.'
              : 'Rincian penjualan, laba, dan persediaan terkini.'}
          </p>
        </div>
        <div className="actions">
          <div className="select">
            <CalendarDays />
            <select aria-label="Periode" value={days} onChange={(e) => setDays(+e.target.value)}>
              {[7, 14, 30, 60].map((d) => (
                <option key={d} value={d}>
                  {d} hari terakhir
                </option>
              ))}
            </select>
          </div>
          <button className="primary" disabled={loading} onClick={download}>
            <Download />
            {loading ? 'Memproses…' : 'Ekspor CSV'}
          </button>
        </div>
      </div>
      <section className="metrics">
        {metrics.map(([label, Icon, read], i) => {
          const value = read(report.current),
            before = read(report.previous),
            diff = before ? Math.round(((value - before) * 1000) / before) / 10 : 0
          return (
            <article key={label} className={'metric tone' + i}>
              <div>
                <Icon />
                {label}
              </div>
              <strong>{i === 2 ? value.toLocaleString('id-ID') : rupiah(value)}</strong>
              <div className="compare">
                {before ? (
                  <>
                    <span className={diff < 0 ? 'down' : 'up'}>
                      {diff < 0 ? <ArrowDownRight /> : <ArrowUpRight />}
                      {Math.abs(diff).toLocaleString('id-ID')}%
                    </span>{' '}
                    vs {days} hari lalu
                  </>
                ) : (
                  'Belum ada pembanding'
                )}
              </div>
            </article>
          )
        })}
      </section>
      <div className="dashgrid">
        <article>
          <div className="row chartTitle">
            <h2>Tren penjualan</h2>
            <div className="legend">
              <i />
              Omzet
              <i />
              Laba kotor
            </div>
          </div>
          <div className="chart">
            {report.current.orders ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chart} margin={{ left: -10, right: 6, top: 10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="fill" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#19a584" stopOpacity=".26" />
                      <stop offset="100%" stopColor="#19a584" stopOpacity=".01" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 5" />
                  <XAxis
                    dataKey="day"
                    minTickGap={20}
                    tickMargin={10}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: 'var(--muted)', fontSize: 11 }}
                  />
                  <YAxis
                    tickFormatter={(v) =>
                      v >= 1000000
                        ? (v / 1000000).toLocaleString('id-ID') + ' jt'
                        : v / 1000 + ' rb'
                    }
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: 'var(--muted)', fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      background: 'var(--panel)',
                      borderColor: 'var(--line)',
                    }}
                    formatter={(v) => rupiah(Number(v))}
                  />
                  <Area
                    isAnimationActive={false}
                    type="monotone"
                    dataKey="Omzet"
                    stroke="var(--green)"
                    strokeWidth={3}
                    fill="url(#fill)"
                  />
                  <Area
                    isAnimationActive={false}
                    type="monotone"
                    dataKey="Laba"
                    stroke="#ef9b37"
                    strokeWidth={2.5}
                    fill="none"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <Empty>Belum ada penjualan</Empty>
            )}
          </div>
        </article>
        <article>
          <div className="row">
            <h2>Produk terlaris</h2>
            <span className="muted text-xs">Unit terjual</span>
          </div>
          {report.best.map((p, i) => (
            <div key={p.id} className="best">
              <b>{i + 1}</b>
              <div className="grow">
                {p.name}
                <div className="bar">
                  <i style={{ width: (p.units / report.best[0].units) * 100 + '%' }} />
                </div>
              </div>
              <strong>{p.units}</strong>
            </div>
          ))}
          {!report.best.length && <Empty>Belum ada produk terjual</Empty>}
        </article>
        <article>
          <div className="row">
            <h2>Transaksi terbaru</h2>
            {overview && (
              <button className="link" onClick={() => go('report')}>
                Laporan
                <ArrowRight />
              </button>
            )}
          </div>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Transaksi</th>
                  <th>Cabang</th>
                  <th>Metode</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {report.recent.slice(0, overview ? 5 : 10).map((s) => (
                  <tr key={s.id}>
                    <td>
                      #{s.id} <span className="muted">{date(s.sold_at)}</span>
                    </td>
                    <td>{s.name}</td>
                    <td>
                      <span className="badge">{s.method === 'cash' ? 'Tunai' : 'QRIS'}</span>
                    </td>
                    <td>{rupiah(s.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!report.recent.length && <Empty>Belum ada transaksi</Empty>}
        </article>
        <article>
          <div className="row">
            <h2>Perlu perhatian</h2>
            <TriangleAlert className="amber" />
          </div>
          <p className="muted mb-3">
            {low.length} stok menipis · {report.reviews} transaksi ditandai
          </p>
          {low.slice(0, 5).map((s) => (
            <div className="row notice" key={s.branch + s.id}>
              <div>
                {s.name}
                <p>{s.branch}</p>
              </div>
              <span className="badge warn">{s.stock} unit</span>
            </div>
          ))}
          {!low.length && <Empty>Stok mencukupi</Empty>}
        </article>
      </div>
      <article>
        <h2>Performa cabang</h2>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Cabang</th>
                <th>Transaksi</th>
                <th>Omzet</th>
                <th>Laba kotor</th>
              </tr>
            </thead>
            <tbody>
              {report.branches.map((b) => (
                <tr key={b.name}>
                  <td>{b.name}</td>
                  <td>{b.orders}</td>
                  <td>{rupiah(b.revenue)}</td>
                  <td>{rupiah(b.profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
      {!overview && (
        <article className="mt-5">
          <h2>Persediaan terkini</h2>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Produk</th>
                  <th>Cabang</th>
                  <th>Stok</th>
                </tr>
              </thead>
              <tbody>
                {report.stocks.map((p) => (
                  <tr key={p.branch + p.id}>
                    <td>{p.name}</td>
                    <td>{p.branch}</td>
                    <td>{p.stock}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      )}
    </>
  )
}
