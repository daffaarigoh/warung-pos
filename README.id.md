# Warung POS

[English](README.md) · [Keputusan teknis](docs/keputusan.md) · [Portfolio](docs/portfolio.md)

Pelanggan sudah membayar dan membawa barang ketika internet warung terputus. Kasir tetap bisa mencatat transaksi, memeriksa antrean di perangkat, dan menyinkronkan penjualan saat jaringan kembali.

Proyek portfolio Full Stack oleh Muhammad Daffa Arigoh. Seluruh identitas toko, pengguna, dan transaksi contoh bersifat fiktif.

![Dashboard](docs/images/portfolio.png)

![Kasir](docs/images/pos-Kasir-1440.png)

<img src="docs/images/dashboard-Pemilik-375.png" width="30%" alt="Pemilik"> <img src="docs/images/dashboard-Kepala-375.png" width="30%" alt="Kepala cabang"> <img src="docs/images/pos-Kasir-375.png" width="30%" alt="Kasir">

## Menjalankan dari clone baru

Gunakan Docker Desktop dengan container Linux dan Compose v2 atau lebih baru. Aktifkan Docker dan pastikan port 8080 tersedia. Jalankan dari direktori utama proyek. Build pertama memerlukan internet. PHP, Composer, dan Node berjalan di dalam Docker.

```sh
docker compose up -d
docker compose ps
```

Buka [localhost:8080](http://localhost:8080) setelah status app menjadi healthy. Compose membuat `.env` yang diabaikan Git, mengisi kunci aplikasi dan kata sandi database acak, memasang dependensi, membangun tampilan, menjalankan migrasi, mengisi data lokal, dan menyalakan Horizon. Container setup dan assets berhenti setelah tugasnya selesai.

Pantau proses dengan `docker compose logs -f setup assets app horizon`. Gunakan `docker compose down` untuk berhenti tanpa menghapus data. Simpan .env selama volume database masih dipakai. Jika Dockerfile berubah, jalankan `docker compose up -d --build`.

## Akun demo

Kelima akun memakai kata sandi lokal `WarungDemo26!`. Akun pemilik berlaku untuk kedua cabang. Tombol demo di halaman masuk mengisi email dan kata sandi.

| | Melati Raya | Kemuning |
|---|---|---|
| Pemilik | pemilik@warung.test | pemilik@warung.test |
| Kepala cabang | kepala@warung.test | kepala2@warung.test |
| Kasir | kasir@warung.test | kasir2@warung.test |

Data awal mencakup 60 produk dan 60 hari penjualan. Nominal memakai rupiah bulat dan periode laporan mengikuti zona waktu Jakarta.

1. Masuk sebagai **Kasir**, isi modal awal dan pilih **Buka shift**. Tunggu katalog termuat. Tekan F2 untuk mencari produk. Pemindai USB dapat mengirim barcode diikuti Enter. F9 membuka pembayaran.
2. Aktifkan mode offline di DevTools Chromium. Buat satu transaksi tunai dan satu QRIS simulasi. Muat ulang halaman dan periksa jumlah antrean. Sambungkan internet dan biarkan kasir terbuka sampai antrean habis.
3. Di profil browser lain, masuk sebagai **Pemilik**. Periksa **Laporan** untuk melihat omzet, laba kotor, produk terlaris, transaksi terbaru, dan stok. **Ekspor CSV** membuat pekerjaan di antrean. Gunakan **Tim & cabang** untuk mengelola pengguna.
4. Sebagai **Kepala cabang**, buka **Produk & stok → Catat stok** untuk pembelian, retur masuk, transfer dan penyesuaian. Buka **Kartu stok** untuk menelusuri pergerakan. Periksa struk yang ditandai di **Transaksi**.

## Alur penjualan

```mermaid
flowchart TD
 A[Pembayaran selesai] --> B[Simpan UUID dan kurangi stok lokal di Dexie]
 B --> C{Terhubung?}
 C -->|Belum| D[Tunggu di perangkat]
 D -->|Internet kembali| C
 C -->|Ya| E[Periksa kasir dan kunci shift]
 E --> F{Struk identik sudah ada?}
 F -->|Ya| G[Kembalikan struk lama]
 F -->|Belum| H[Periksa versi harga dan kunci stok]
 H --> I[Simpan transaksi, modal dan pergerakan]
 I --> J{Stok negatif?}
 J -->|Ya| K[Tandai untuk diperiksa]
 J -->|Tidak| L[Konfirmasi dan hapus dari antrean lokal]
 K --> L
 G --> L
```

Mulai membaca kode dari [Checkout](app/Checkout.php), [Inventory](app/Inventory.php), [antrean offline](resources/js/offline.ts), dan [ekspor](app/ExportSales.php). Aplikasi memakai Laravel 13, PHP 8.5, MySQL 9.7, Redis, Horizon, React 19, TypeScript, Inertia 3 dan Tailwind CSS 4. TanStack Table menangani pengurutan, Recharts menggambar grafik, dan Lucide menyediakan ikon.

## Tes dan pemeriksaan

Jalankan berurutan ketika layanan sudah aktif.

```sh
docker compose exec -T app vendor/bin/pint --test
docker compose exec -T app vendor/bin/pest
docker compose run --rm --no-deps assets npm run lint
docker compose run --rm --no-deps assets npm run typecheck
docker compose run --rm --no-deps assets npm run build
docker compose run --rm --no-deps browser npm test
```

Pest 5 membuat ulang database khusus `warung_test` di MySQL asli. Tes konkurensi menjalankan dua proses PHP yang memperebutkan kunci stok. Playwright menggunakan Chromium dan database demo aktif. Pengujian menambahkan dua penjualan, membuka dan menutup shift, mengunduh ekspor, serta memperbarui tangkapan layar. Pakai salinan demo khusus. Lihat juga [alur CI](.github/workflows/ci.yml).

## Batasan

- Konfigurasi ditujukan untuk demo lokal. Kata sandi demo bersifat publik. Jangan buka server pengembangan ke internet.
- Masuk, perubahan shift, dan administrasi memerlukan koneksi. Gunakan satu profil browser khusus dan satu perangkat per shift. Menghapus data situs atau kehilangan perangkat sebelum sinkronisasi dapat menghilangkan transaksi. Jika sesi berakhir, masuk kembali sebagai kasir yang sama.
- Stok offline bersifat sementara. Saat stok negatif, penjualan tetap diterima dan perlu pemeriksaan fisik. UUID yang dipakai ulang dengan isi berbeda ditolak.
- Retur hanya menambah stok. Pembelian tidak otomatis menghitung ulang modal. Ubah modal di editor produk. Transfer mensyaratkan SKU terdaftar pada kedua cabang.
- QRIS berupa simulasi. Pembayaran sungguhan, pajak, akuntansi lengkap, marketplace, dan AI di luar cakupan.
