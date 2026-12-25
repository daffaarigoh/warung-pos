import { useEffect, useRef, useState } from 'react'
import { Upload, Trash2 } from 'lucide-react'
import QRCode from 'qrcode'
import { api, errorText, Field, Modal, type Shared } from './core'

export function Qr({ text, size = 240 }: { text: string; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    void QRCode.toCanvas(ref.current, text, { width: size, margin: 2, errorCorrectionLevel: 'M' })
  }, [text, size])
  return <canvas ref={ref} role="img" aria-label="Kode QRIS toko" className="qr" />
}
/** Reads the text of a QR code from a photo, inside the browser. The picture is never uploaded. */
async function read(file: File) {
  const [{ default: jsQR }, image] = await Promise.all([import('jsqr'), createImageBitmap(file)])
  const scale = Math.min(1, 1400 / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  const context = canvas.getContext('2d')!
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height)
  return jsQR(pixels.data, pixels.width, pixels.height)?.data
}
export function Settings({ store, notify }: Shared) {
  const [name, setName] = useState(store.name),
    [qris, setQris] = useState(store.qris),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  return (
    <>
      <div className="heading">
        <div>
          <h1>Toko</h1>
          <p>Nama ini muncul di struk dan halaman masuk.</p>
        </div>
      </div>
      <article className="max-w-xl">
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            setBusy(true)
            setError('')
            try {
              await api('/api/store', { name, qris })
              notify('Pengaturan toko disimpan')
              setTimeout(() => location.reload(), 700)
            } catch (e) {
              setError(errorText(e))
              setBusy(false)
            }
          }}
        >
          <Field label="Nama warung">
            <input value={name} maxLength={70} required onChange={(e) => setName(e.target.value)} />
          </Field>
          <h2 className="mt-8">QRIS toko</h2>
          <p className="muted my-2">
            Unggah gambar QRIS dari bank atau dompet digitalmu. Kasir menunjukkannya ke pembeli,
            lalu memeriksa uang masuk di aplikasi bank.
          </p>
          {qris && <Qr text={qris} />}
          <div className="actions my-4">
            <button type="button" onClick={() => file.current?.click()}>
              <Upload />
              {qris ? 'Ganti gambar' : 'Pilih gambar QRIS'}
            </button>
            {qris && (
              <button type="button" onClick={() => setQris(null)}>
                <Trash2 />
                Hapus
              </button>
            )}
          </div>
          <input
            ref={file}
            type="file"
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            aria-label="Gambar QRIS"
            onChange={async (e) => {
              const picked = e.target.files?.[0]
              e.target.value = ''
              if (!picked) return
              const text = await read(picked).catch(() => undefined)
              setError(text ? '' : 'Kode QR tidak terbaca. Coba gambar yang lebih jelas.')
              if (text) setQris(text)
            }}
          />
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy ? 'Menyimpan…' : 'Simpan toko'}
          </button>
        </form>
      </article>
    </>
  )
}
export function ChangePassword({
  close,
  notify,
}: {
  close: () => void
  notify: (m: string) => void
}) {
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  return (
    <Modal title="Ganti kata sandi" close={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          const data = Object.fromEntries(new FormData(e.currentTarget))
          setBusy(true)
          setError('')
          try {
            await api('/api/password', data)
            close()
            notify('Sandi diganti. Perangkat lain sudah keluar.')
          } catch (e) {
            setError(errorText(e))
            setBusy(false)
          }
        }}
      >
        <Field label="Kata sandi sekarang">
          <input name="current" type="password" autoComplete="current-password" required />
        </Field>
        <Field label="Kata sandi baru, minimal 10 karakter">
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={10}
            maxLength={70}
            required
          />
        </Field>
        {error && <p role="alert">{error}</p>}
        <button className="primary w-full" disabled={busy}>
          Simpan sandi baru
        </button>
      </form>
    </Modal>
  )
}
