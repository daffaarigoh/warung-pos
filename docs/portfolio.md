# Warung POS

**Muhammad Daffa Arigoh** · Full Stack Developer

**Laravel** · **React** · **MySQL** · **IndexedDB**

![Layar kasir, 1600 × 900](images/portfolio.png)

## Indonesia

**Masalah.** Saat koneksi internet warung terputus, kasir tetap harus melayani pembeli. Dua kasir bisa menjual unit terakhir dari stok yang sama sebelum perangkat mereka tersambung kembali.

**Pendekatan.** Saya membangun aplikasi kasir multibranch dengan antrean transaksi di IndexedDB. Setiap struk memiliki UUID. Saat tersambung kembali, Laravel memeriksa shift dan versi harga, lalu mengunci saldo persediaan di MySQL dan menyimpan pergerakan stok bersama penjualan.

**Hasil pengujian.** Tiga pengiriman struk identik menghasilkan satu penjualan. Dalam simulasi dua kasir yang masing-masing menjual tiga unit dari persediaan lima, saldo akhir menjadi −1 dan satu penjualan ditandai untuk diperiksa. Di Chromium, dua transaksi offline bertahan setelah halaman dimuat ulang dan muncul di laporan pemilik setelah perangkat terhubung.

## English

**Problem.** A neighborhood store must keep selling during network outages. Separate registers may both sell the last available unit before they reconnect.

**Approach.** I built a multi-branch register that stores pending receipts in IndexedDB. Each receipt carries a UUID. On reconnect, Laravel verifies shift ownership and historical prices, locks inventory rows in MySQL and commits stock movements alongside the sale.

**Test results.** Three deliveries of the same receipt produced one sale. With five units in stock, two concurrent cashiers selling three units each left a balance of −1 and exactly one flagged sale. In Chromium, two offline receipts survived a reload and appeared in the owner report after reconnection.

## Flowchart

1. Open a shift and load the branch catalog.
2. Accept cash or show the store's QRIS code.
3. Save a UUID-tagged receipt locally and update the device balance.
4. Send queued receipts when connected.
5. Check the shift, deduplicate and lock inventory rows.
6. Store historical price, cost and stock movements together.
7. Flag negative balances, acknowledge the receipt and refresh reports.

[MySQL tests](../tests/Feature/CheckoutTest.php) · [Browser tests](../tests/browser/store.spec.ts) · [Keputusan teknis](keputusan.md)

The screenshot uses synthetic store data. Results describe test cases, with no claims about real customers or production throughput.
