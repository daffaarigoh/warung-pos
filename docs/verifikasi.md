# Verifikasi lokal

Pengujian dilakukan pada 25 Desember 2026 memakai Docker Desktop dengan container Linux. Waktu di bawah berasal dari satu eksekusi lokal dan tidak mengukur kapasitas produksi.

| Pemeriksaan | Hasil |
| --- | --- |
| Laravel Pint | Lulus untuk 26 berkas PHP |
| Pest 5.5.0 | 13 tes lulus, 75 assertion, 115,95 detik |
| ESLint dan Prettier | Lulus |
| TypeScript 5.9.3 | Lulus tanpa kesalahan tipe |
| Build Vite | Lulus |
| Playwright 1.56.1 dengan Chrome | 1 tes pembukaan warung dan 4 tes toko lulus |

## Lingkungan

- PHP 8.5.14, Laravel 13.49.0, Inertia Laravel 3.8.0, Horizon 5.52.0, MySQL 9.7.4 dan Redis 8.
- React 19.3.1, Inertia React 3.12.0, Tailwind CSS 4.3.5, Dexie 4.4.7, Recharts 3.11.3, TanStack Table 8.21.3 dan Lucide React 1.96.0.
- Tes PHP memakai database MySQL khusus warung_test. Tes browser berjalan di proyek Compose terpisah dengan databasenya sendiri: tes pembukaan memakai database kosong, tes lainnya memakai data contoh.

## Bukti yang diuji

- [Tes penjualan](../tests/Feature/CheckoutTest.php) mencakup tiga pengiriman identik, dua proses kasir independen, stok negatif, pencocokan saldo dengan kartu stok, harga historis, pembayaran kurang, pengiriman ulang setelah shift tutup, validitas harga dan otorisasi transfer.
- [Tes akses](../tests/Feature/AccessTest.php) memeriksa larangan mengakses laporan, ekspor, operasi pengelolaan, dan data cabang lain bagi kasir.
- [Tes pembukaan](../tests/Feature/SetupTest.php) memeriksa bahwa warung hanya bisa dibuka sekali, penggantian sandi mengakhiri sesi lain, dan hanya kode QRIS dengan checksum benar yang diterima.
- [Tes Chromium](../tests/browser/store.spec.ts) membuat dua penjualan offline, memuat ulang kasir, menyambung kembali dan memeriksa jumlah struk dan stok di laporan. Tes lainnya membuka halaman setiap peran pada 375 dan 1440 piksel, memeriksa lebar halaman serta menguji unduhan CSV. Tangkapan layar portfolio berukuran 1600 × 900.

## Perbaikan selama verifikasi

Impor font awal tidak dikenali Vite. Setelah jalurnya diperbaiki, build berhasil. Tangkapan layar pertama memperlihatkan tab kategori bertumpuk di ponsel. Tombol sekarang membungkus ke baris berikutnya dan tes memeriksa lebar label. Saat build Docker dan browser berjalan bersamaan, satu permintaan laporan melewati batas waktu. Laporan kini memiliki batas tunggu tersendiri. Seluruh tes browser lulus saat dijalankan kembali setelah build selesai.

Pengujian menggunakan simulasi koneksi Chromium. Pemindai USB fisik dan ponsel fisik belum diuji. Lihat [riwayat GitHub Actions](https://github.com/daffaarigoh/warung-pos/actions/workflows/ci.yml) untuk hasil CI per commit. Perintah reproduksi tersedia di [README](../README.id.md).
