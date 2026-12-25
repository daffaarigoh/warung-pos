import { useState, useEffect, type ReactNode } from 'react'
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  type ColumnDef,
} from '@tanstack/react-table'
import {
  Plus,
  ArrowUpDown,
  Search,
  Clock,
  PackagePlus,
  ArrowRightLeft,
  Check,
  Store,
} from 'lucide-react'
import {
  api,
  Empty,
  Field,
  Loading,
  Modal,
  errorText,
  date,
  roles,
  rupiah,
  initials,
  type User,
  type Shared,
  type Sale,
  type Product,
} from './core'

function Data<T>({ data, columns }: { data: T[]; columns: ColumnDef<T>[] }) {
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })
  if (!data.length) return <Empty>Belum ada data yang sesuai</Empty>
  return (
    <div className="scroll">
      <table className="records">
        <thead>
          {table.getHeaderGroups().map((g) => (
            <tr key={g.id}>
              {g.headers.map((h) => (
                <th key={h.id}>
                  <button
                    className="plain"
                    disabled={!h.column.getCanSort()}
                    onClick={h.column.getToggleSortingHandler()}
                  >
                    {flexRender(h.column.columnDef.header, h.getContext())}
                    {h.column.getCanSort() && <ArrowUpDown />}
                  </button>
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((r) => (
            <tr key={r.id}>
              {r.getVisibleCells().map((c) => (
                <td key={c.id} data-label={String(c.column.columnDef.header)}>
                  {flexRender(c.column.columnDef.cell, c.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
function Remote<T>({ path, children }: { path: string; children: (data: T[]) => ReactNode }) {
  const [data, setData] = useState<T[]>(),
    [error, setError] = useState(''),
    [retry, setRetry] = useState(0)
  useEffect(() => {
    let active = true
    setError('')
    api<T[]>(path)
      .then((d) => {
        if (active) setData(d)
      })
      .catch((e) => {
        if (active) setError(errorText(e))
      })
    return () => {
      active = false
    }
  }, [path, retry])
  return error ? (
    <div className="empty">
      {error}
      <button onClick={() => setRetry(retry + 1)}>Coba lagi</button>
    </div>
  ) : data ? (
    children(data)
  ) : (
    <Loading />
  )
}
function Save({
  children,
  label,
  submit,
  disabled = false,
}: {
  children: ReactNode
  label: string
  submit: (d: Record<string, string>) => Promise<void>
  disabled?: boolean
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
        setBusy(true)
        try {
          await submit(data)
        } catch (e) {
          setError(errorText(e))
        } finally {
          setBusy(false)
        }
      }}
    >
      {children}
      {error && <p role="alert">{error}</p>}
      <button className="primary w-full mt-3" disabled={disabled || busy}>
        {busy ? 'Menyimpan…' : label}
      </button>
    </form>
  )
}
function Input({
  label,
  name,
  value,
  type = 'text',
  locked = false,
  optional = false,
}: {
  label: string
  name: string
  value?: string | number
  type?: string
  locked?: boolean
  optional?: boolean
}) {
  return (
    <Field label={label}>
      <input name={name} type={type} readOnly={locked} required={!optional} defaultValue={value} />
    </Field>
  )
}
function Active({ value }: { value: number }) {
  return (
    <Field label="Status">
      <select name="active" defaultValue={value}>
        <option value="1">Aktif</option>
        <option value="0">Nonaktif</option>
      </select>
    </Field>
  )
}
const types = {
  purchase: 'Pembelian',
  return: 'Retur masuk',
  transfer: 'Transfer',
  adjustment: 'Penyesuaian',
  sale: 'Penjualan',
}
export function Stock({
  catalog,
  branches,
  branch,
  refresh,
  notify,
  overview,
}: Shared & { overview: boolean }) {
  const [query, setQuery] = useState(''),
    [low, setLow] = useState(overview),
    [edit, setEdit] = useState<Product>(),
    [dialog, setDialog] = useState(''),
    [kind, setKind] = useState('purchase'),
    [fresh, setFresh] = useState(false)
  const products = catalog.products,
    thin = products.filter((p) => p.stock <= p.minimum)
  const list = (low ? thin : products).filter((p) =>
    (p.name + ' ' + p.barcode + ' ' + p.category).toLowerCase().includes(query.toLowerCase()),
  )
  const close = () => {
    setEdit(undefined)
    setDialog('')
    setFresh(false)
  }
  async function submit({ new_category, ...data }: Record<string, string>) {
    if (new_category)
      data.category_id = String(
        (await api<{ id: number }>('/api/categories', { name: new_category })).id,
      )
    await api('/api/' + dialog, { branch_id: branch, ...data })
    close()
    await refresh()
    notify('Perubahan disimpan')
  }
  return (
    <>
      <div className="heading">
        <div>
          <h1>{overview ? 'Ringkasan cabang' : 'Produk & stok'}</h1>
          <p>Kelola persediaan dan harga jual per cabang.</p>
        </div>
        <div className="actions">
          <button onClick={() => setDialog('stock-movements')}>
            <ArrowRightLeft />
            Catat stok
          </button>
          <button className="primary" onClick={() => setDialog('products')}>
            <Plus />
            Produk
          </button>
        </div>
      </div>
      <div className="mini">
        <article>
          <PackagePlus />
          Total produk<h1>{products.length}</h1>
        </article>
        <article>
          Unit tersedia<h1>{products.reduce((a, p) => a + p.stock, 0)}</h1>
        </article>
        <article>
          Stok menipis<h1>{thin.length}</h1>
        </article>
      </div>
      <article>
        <div className="row flex-wrap gap-3">
          <div className="finder">
            <Search />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nama, kategori, atau barcode"
            />
          </div>
          <button className={low ? 'selected' : ''} onClick={() => setLow(!low)}>
            {low ? 'Tampilkan semua' : 'Stok menipis'}
          </button>
        </div>
        <Data
          data={list}
          columns={[
            {
              header: 'Produk',
              accessorKey: 'name',
              cell: ({ row: { original: p } }) => (
                <>
                  <strong>{p.name}</strong>
                  <p className="muted">
                    {p.barcode} {!p.active && '· Nonaktif'}
                  </p>
                </>
              ),
            },
            { header: 'Kategori', accessorKey: 'category' },
            {
              header: 'Harga jual',
              accessorKey: 'price',
              cell: (c) => rupiah(+String(c.getValue())),
            },
            {
              header: 'Stok',
              accessorKey: 'stock',
              cell: ({ row: { original: p } }) => (
                <span className={'badge ' + (p.stock <= p.minimum ? 'warn' : '')}>
                  {p.stock} unit
                </span>
              ),
            },
            {
              header: 'Aksi',
              cell: ({ row: { original: p } }) => (
                <div className="actions">
                  <button
                    onClick={() => {
                      setEdit(p)
                      setDialog('products')
                    }}
                  >
                    Ubah
                  </button>
                  <button
                    onClick={() => {
                      setEdit(p)
                      setDialog('stock-movements')
                    }}
                  >
                    Catat
                  </button>
                </div>
              ),
            },
          ]}
        />
      </article>
      {dialog === 'products' && (
        <Modal title={edit ? 'Ubah produk' : 'Tambah produk'} close={close}>
          <Save label="Simpan produk" submit={submit}>
            <Input name="name" label="Nama produk" value={edit?.name} locked={!!edit} />
            <Input name="barcode" label="Barcode / SKU" value={edit?.barcode} locked={!!edit} />
            <Field label="Kategori">
              <select
                name="category_id"
                defaultValue={edit?.category_id}
                onChange={(e) => setFresh(e.target.value === 'new')}
              >
                {catalog.categories
                  .filter((c) => !edit || c.id === edit.category_id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                {!edit && <option value="new">Kategori baru…</option>}
              </select>
            </Field>
            {fresh && <Input name="new_category" label="Nama kategori baru" />}
            <div className="grid grid-cols-2 gap-3">
              <Input name="price" label="Harga jual" type="number" value={edit?.price} />
              <Input name="cost" label="Modal" type="number" value={edit?.cost} />
            </div>
            <Input
              name="minimum"
              label="Batas stok menipis"
              type="number"
              value={edit?.minimum ?? 10}
            />
            <Active value={edit?.active ?? 1} />
          </Save>
        </Modal>
      )}
      {dialog === 'stock-movements' && (
        <Modal title="Catat perubahan stok" close={close}>
          <Save label="Simpan perubahan" submit={submit}>
            <Field label="Jenis">
              <select name="type" value={kind} onChange={(e) => setKind(e.target.value)}>
                {Object.entries(types)
                  .filter(([k]) => k !== 'sale')
                  .map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Produk">
              <select name="product_id" required defaultValue={edit?.id}>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {p.stock}
                  </option>
                ))}
              </select>
            </Field>
            {kind === 'transfer' && (
              <Field label="Tujuan">
                <select name="destination" required>
                  {branches
                    .filter((b) => b.id !== branch)
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                </select>
              </Field>
            )}
            <Input
              name="qty"
              label={kind === 'adjustment' ? 'Perubahan (+ atau −)' : 'Jumlah unit'}
              type="number"
            />
            <Input name="note" label="Catatan / nomor bukti" />
          </Save>
        </Modal>
      )}
    </>
  )
}
export function Shifts({
  catalog,
  user,
  go,
  notify,
  refresh,
  pending,
  online,
}: Shared & { pending: number; online: boolean }) {
  const active = catalog.shifts.find((s) => !s.closed_at)
  const closing = !!active
  return (
    <>
      <div className="heading">
        <div>
          <h1>Shift kas</h1>
          <p>Periksa saldo laci kas dan selisih setiap shift.</p>
        </div>
      </div>
      {user.role === 'cashier' && (
        <article className="shift">
          <div>
            <Clock />
            <h2>{closing ? 'Shift #' + active.id + ' berjalan' : 'Siap mulai berjualan?'}</h2>
            <p>
              {closing
                ? 'Kas seharusnya ' + rupiah(active.opening + Number(active.cash))
                : 'Hitung uang di laci sebelum membuka kasir.'}
            </p>
            {closing && <button onClick={() => go('pos')}>Ke kasir</button>}
          </div>
          <Save
            key={active?.id}
            label={closing ? 'Tutup shift' : 'Buka shift'}
            disabled={!online || !!pending}
            submit={async (d) => {
              const r = await api<{ difference: number }>(
                '/api/shifts/' + (closing ? 'close' : 'open'),
                d,
              )
              await refresh()
              if (!closing) go('pos')
              notify(closing ? 'Selisih kas ' + rupiah(r.difference) : 'Shift dibuka')
            }}
          >
            <Input
              name="amount"
              label={closing ? 'Kas aktual (Rp)' : 'Modal awal (Rp)'}
              type="number"
            />
            {(!online || !!pending) && (
              <p>Hubungkan internet dan sinkronkan semua transaksi dahulu.</p>
            )}
          </Save>
        </article>
      )}
      <article>
        <h2>Riwayat shift</h2>
        <Data
          data={catalog.shifts}
          columns={[
            { header: 'Kasir', accessorKey: 'name' },
            { header: 'Dibuka', accessorKey: 'opened_at', cell: (c) => date(String(c.getValue())) },
            { header: 'Modal', accessorKey: 'opening', cell: (c) => rupiah(Number(c.getValue())) },
            {
              header: 'Penjualan tunai',
              accessorKey: 'cash',
              cell: (c) => rupiah(Number(c.getValue())),
            },
            {
              header: 'Selisih',
              accessorKey: 'difference',
              cell: (c) => (c.getValue() === null ? 'Berjalan' : rupiah(Number(c.getValue()))),
            },
          ]}
        />
      </article>
    </>
  )
}
export function History({ branch, user, notify }: Shared) {
  const [version, setVersion] = useState(0)
  return (
    <>
      <div className="heading">
        <div>
          <h1>Transaksi</h1>
          <p>100 penjualan tersinkron terbaru, dengan prioritas pemeriksaan.</p>
        </div>
        <button onClick={() => setVersion(version + 1)}>Perbarui</button>
      </div>
      <article>
        <Remote<Sale> key={version} path={'/api/sales?branch_id=' + branch}>
          {(data) => (
            <Data
              data={data}
              columns={[
                {
                  header: 'Struk',
                  accessorKey: 'id',
                  cell: (c) => (
                    <>
                      <strong>#{c.row.original.uuid.slice(0, 8)}</strong>
                      <p className="muted">{date(c.row.original.sold_at)}</p>
                    </>
                  ),
                },
                { header: 'Kasir', accessorKey: 'name' },
                {
                  header: 'Metode',
                  accessorKey: 'method',
                  cell: (c) => (c.getValue() === 'cash' ? 'Tunai' : 'QRIS'),
                },
                {
                  header: 'Total',
                  accessorKey: 'total',
                  cell: (c) => rupiah(Number(c.getValue())),
                },
                {
                  header: 'Status',
                  cell: ({ row: { original: s } }) =>
                    !s.needs_review ? (
                      <span className="badge">Tercatat</span>
                    ) : user.role === 'cashier' ? (
                      'Perlu ditinjau'
                    ) : (
                      <button
                        onClick={async () => {
                          try {
                            await api('/api/sales/' + s.id + '/review', {})
                            setVersion(version + 1)
                          } catch (e) {
                            notify(errorText(e))
                          }
                        }}
                      >
                        <Check />
                        Tandai diperiksa
                      </button>
                    ),
                },
              ]}
            />
          )}
        </Remote>
      </article>
    </>
  )
}
type Move = {
  id: number
  name: string
  type: keyof typeof types
  created_at: string
  actor: string
  note: string
  qty: number
  reference: string
}
export function Ledger({ branch, catalog }: Shared) {
  const [product, setProduct] = useState('')
  return (
    <>
      <div className="heading">
        <div>
          <h1>Kartu stok</h1>
          <p>150 pergerakan terakhir dari persediaan cabang.</p>
        </div>
        <select aria-label="Produk" onChange={(e) => setProduct(e.target.value)}>
          <option value="">Semua produk</option>
          {catalog.products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      <article>
        <Remote<Move>
          path={
            '/api/stock-movements?branch_id=' + branch + (product ? '&product_id=' + product : '')
          }
        >
          {(data) => (
            <Data
              data={data}
              columns={[
                {
                  header: 'Waktu',
                  accessorKey: 'created_at',
                  cell: (c) => date(String(c.getValue())),
                },
                { header: 'Produk', accessorKey: 'name' },
                { header: 'Jenis', accessorKey: 'type', cell: (c) => types[c.row.original.type] },
                {
                  header: 'Perubahan',
                  accessorKey: 'qty',
                  cell: (c) => (
                    <strong className={Number(c.getValue()) > 0 ? 'up' : 'down'}>
                      {Number(c.getValue()) > 0 ? '+' : ''}
                      {String(c.getValue())}
                    </strong>
                  ),
                },
                { header: 'Petugas', accessorKey: 'actor' },
                {
                  header: 'Bukti',
                  cell: (c) => c.row.original.note || '#' + c.row.original.reference.slice(0, 8),
                },
              ]}
            />
          )}
        </Remote>
      </article>
    </>
  )
}
type Member = User & { active: number; email: string }
export function Staff({ branches, notify }: Shared) {
  const [edit, setEdit] = useState<Member>(),
    [dialog, setDialog] = useState(''),
    [version, setVersion] = useState(0)
  const close = () => {
    setDialog('')
    setEdit(undefined)
  }
  return (
    <>
      <div className="heading">
        <div>
          <h1>Tim & cabang</h1>
          <p>Atur lokasi toko dan hak akses tim Anda.</p>
        </div>
        <div className="actions">
          <button onClick={() => setDialog('branch')}>
            <Store />
            Cabang baru
          </button>
          <button className="primary" onClick={() => setDialog('user')}>
            <Plus />
            Anggota
          </button>
        </div>
      </div>
      <article>
        <h2>Anggota tim</h2>
        <Remote<Member> key={version} path="/api/users">
          {(data) => (
            <Data
              data={data}
              columns={[
                {
                  accessorKey: 'name',
                  header: 'Nama',
                  cell: (c) => (
                    <div className="flex gap-3 items-center">
                      <div className="avatar">{initials(c.row.original.name)}</div>
                      <div>
                        {c.row.original.name}
                        <p className="muted">{c.row.original.email}</p>
                      </div>
                    </div>
                  ),
                },
                { accessorKey: 'role', header: 'Peran', cell: (c) => roles[c.row.original.role] },
                {
                  header: 'Cabang',
                  cell: (c) =>
                    branches.find((b) => b.id === c.row.original.branch_id)?.name || 'Semua',
                },
                {
                  header: 'Status',
                  cell: (c) => (
                    <span className="badge">{c.row.original.active ? 'Aktif' : 'Nonaktif'}</span>
                  ),
                },
                {
                  header: 'Aksi',
                  cell: (c) =>
                    c.row.original.role !== 'owner' && (
                      <button
                        onClick={() => {
                          setDialog('user')
                          setEdit(c.row.original)
                        }}
                      >
                        Ubah
                      </button>
                    ),
                },
              ]}
            />
          )}
        </Remote>
      </article>
      {dialog === 'branch' && (
        <Modal title="Tambah cabang" close={close}>
          <Save
            label="Simpan"
            submit={async (d) => {
              await api('/api/branches', d)
              location.reload()
            }}
          >
            <Input name="name" label="Nama cabang" />
          </Save>
        </Modal>
      )}
      {dialog === 'user' && (
        <Modal title={edit ? 'Ubah akun' : 'Anggota baru'} close={close}>
          <Save
            label="Simpan"
            submit={async (d) => {
              await api('/api/users', { ...d, id: edit?.id })
              close()
              setVersion(version + 1)
              notify('Akun disimpan')
            }}
          >
            <Input name="name" value={edit?.name} label="Nama" />
            <Input name="email" value={edit?.email} label="Email" type="email" />
            <Input
              name="password"
              label={edit ? 'Kata sandi baru (opsional)' : 'Kata sandi · minimal 10 karakter'}
              optional={!!edit}
              type="password"
            />
            <Field label="Peran">
              <select name="role" defaultValue={edit?.role}>
                <option value="cashier">Kasir</option>
                <option value="manager">Kepala cabang</option>
              </select>
            </Field>
            <Field label="Cabang">
              <select name="branch_id" defaultValue={edit?.branch_id || branches[0].id}>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </Field>
            <Active value={edit?.active ?? 1} />
          </Save>
        </Modal>
      )}
    </>
  )
}
