import { useRef } from 'react'
import { Printer } from 'lucide-react'
import { Modal, rupiah } from './core'
import { calm, gsap, useGSAP } from './motion'

export type Slip = {
  id: string
  at: string
  lines: { name: string; qty: number; price: number }[]
  total: number
  paid: number
  change: number
  method: 'cash' | 'qris'
}
/** The receipt comes out of the printer line by line. The same paper is what "Cetak" prints. */
export function ReceiptModal({
  slip,
  store,
  branch,
  cashier,
  online,
  close,
}: {
  slip: Slip
  store: string
  branch: string
  cashier: string
  online: boolean
  close: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useGSAP(
    () => {
      if (calm()) return
      const steps = Math.min(16, 7 + slip.lines.length)
      gsap
        .timeline()
        .from('.slip', { yPercent: -100, duration: 0.09 * steps, ease: `steps(${steps})` })
        .from('.lunas', { scale: 3, opacity: 0, rotation: 20, duration: 0.3, ease: 'power3.in' })
        .fromTo('.slip', { y: 0 }, { y: 4, duration: 0.05, yoyo: true, repeat: 1 })
    },
    { scope: ref },
  )
  return (
    <Modal title="Penjualan dicatat" close={close}>
      <div ref={ref} className="printer">
        <div className="slot" aria-hidden="true" />
        <div className="paper">
          <div className="slip">
            <strong className="shop">{store}</strong>
            <p>{branch}</p>
            <p>
              {slip.at}
              <br />
              Struk #{slip.id}, kasir {cashier}
            </p>
            <table>
              <tbody>
                {slip.lines.map((l) => (
                  <tr key={l.name}>
                    <td>
                      {l.name}
                      <br />
                      {l.qty} × {l.price.toLocaleString('id-ID')}
                    </td>
                    <td>{(l.qty * l.price).toLocaleString('id-ID')}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th>Total</th>
                  <td>{rupiah(slip.total)}</td>
                </tr>
                <tr>
                  <th>{slip.method === 'cash' ? 'Tunai' : 'QRIS'}</th>
                  <td>{rupiah(slip.paid)}</td>
                </tr>
                {slip.method === 'cash' && (
                  <tr>
                    <th>Kembalian</th>
                    <td>{rupiah(slip.change)}</td>
                  </tr>
                )}
              </tfoot>
            </table>
            <p>Terima kasih sudah belanja</p>
            <span className="lunas" aria-hidden="true">
              Lunas
            </span>
          </div>
        </div>
      </div>
      <p className="muted text-center my-4">
        {online ? 'Tersimpan di perangkat dan sedang dikirim.' : 'Menunggu sinkronisasi.'}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <button onClick={() => window.print()}>
          <Printer />
          Cetak
        </button>
        <button className="primary" onClick={close}>
          Transaksi baru
        </button>
      </div>
    </Modal>
  )
}
