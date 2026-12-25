import { useState, type ReactNode } from 'react'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import { api, errorText, Field } from './core'
import { Storefront } from './motion'

function Password({ label, fresh = false }: { label: string; fresh?: boolean }) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <Field label={label}>
        <input
          name="password"
          type={show ? 'text' : 'password'}
          autoComplete={fresh ? 'new-password' : 'current-password'}
          minLength={fresh ? 10 : undefined}
          maxLength={70}
          required
        />
      </Field>
      <button
        type="button"
        className="peek"
        aria-label={show ? 'Sembunyikan sandi' : 'Lihat sandi'}
        onClick={() => setShow(!show)}
      >
        {show ? <EyeOff /> : <Eye />}
      </button>
    </div>
  )
}
function Entry({ path, label, children }: { path: string; label: string; children: ReactNode }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        const data = Object.fromEntries(new FormData(e.currentTarget))
        setBusy(true)
        setError('')
        try {
          await api(path, data)
          if ('caches' in window) await caches.delete('warung-cashier')
          location.assign('/')
        } catch (e) {
          setError(errorText(e))
          setBusy(false)
        }
      }}
    >
      {children}
      {error && <p role="alert">{error}</p>}
      <button className="primary w-full mt-2" disabled={busy}>
        {busy ? 'Sebentar…' : label} <ArrowRight />
      </button>
    </form>
  )
}
export function Login({ store }: { store: string }) {
  return (
    <main className="login">
      <Storefront name={store} line="Tetap bisa jualan walau internet putus" />
      <section className="entry">
        <div>
          <h2>Masuk</h2>
          <Entry path="/login" label="Masuk">
            <Field label="Email">
              <input name="email" type="email" autoComplete="username" required />
            </Field>
            <Password label="Kata sandi" />
          </Entry>
          <p className="muted mt-6">Belum punya akun atau lupa sandi? Hubungi pemilik warung.</p>
        </div>
      </section>
    </main>
  )
}
/** Shown once, on a new installation. */
export function Setup() {
  const [name, setName] = useState('')
  return (
    <main className="login">
      <Storefront name={name || 'Warung baru'} line="Pasang papan namanya, lalu buka" />
      <section className="entry">
        <div>
          <h2>Buka warungmu</h2>
          <p className="muted mt-2 mb-6">Langkah ini hanya sekali. Akun pertama adalah pemilik.</p>
          <Entry path="/mulai" label="Buka warung">
            <Field label="Nama warung">
              <input
                name="store"
                value={name}
                maxLength={70}
                autoComplete="organization"
                required
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Field label="Nama cabang pertama">
              <input name="branch" maxLength={70} placeholder="Misalnya: Melati Raya" required />
            </Field>
            <Field label="Namamu">
              <input name="name" maxLength={80} autoComplete="name" required />
            </Field>
            <Field label="Email">
              <input name="email" type="email" maxLength={160} autoComplete="username" required />
            </Field>
            <Password label="Kata sandi, minimal 10 karakter" fresh />
          </Entry>
        </div>
      </section>
    </main>
  )
}
