# Warung POS

[![Verify Warung POS](https://github.com/daffaarigoh/warung-pos/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/daffaarigoh/warung-pos/actions/workflows/ci.yml)

**Aplikasi kasir dan stok untuk warung dengan beberapa cabang.** Kasir bisa menyelesaikan penjualan saat internet putus, memuat ulang halaman, lalu mengirim struk tanpa mengurangi stok dua kali.

[English](README.md) · [Mulai](#menjalankan-dari-clone-baru) · [Alur penjualan](#alur-penjualan) · [Hasil tes](docs/verifikasi.md) · [Keputusan teknis](docs/keputusan.md) · [Portfolio](docs/portfolio.md)

![Layar kasir dengan kartu harga dan keranjang di bawah tenda](docs/images/portfolio.png)

| Peran | Alur kerja |
| --- | --- |
| Kasir | Buka shift, pindai barcode, terima tunai atau QRIS, cetak struk, lalu cocokkan uang di laci. |
| Kepala cabang | Catat pembelian, retur masuk dan transfer. Periksa stok menipis serta riwayat pergerakan barang. |
| Pemilik | Bandingkan cabang, lihat laba, kelola anggota tim dan ekspor CSV lewat antrean. |

<details>
<summary>Lihat ringkasan pemilik dan tampilan ponsel</summary>

![Ringkasan omzet, laba kotor, dan produk terlaris](docs/images/dashboard-Pemilik-1440.png)

<img src="docs/images/dashboard-Pemilik-375.png" width="30%" alt="Pemilik"> <img src="docs/images/dashboard-Kepala-375.png" width="30%" alt="Kepala cabang"> <img src="docs/images/pos-Kasir-375.png" width="30%" alt="Kasir">

</details>

Karya [Muhammad Daffa Arigoh](https://github.com/daffaarigoh). Warung dan penjualan di gambar adalah data contoh.

## Menjalankan dari clone baru

Gunakan Docker Desktop dengan container Linux dan Compose v2 atau lebih baru. Aktifkan Docker dan pastikan port 8080 tersedia. Jalankan dari direktori utama proyek. Build pertama memerlukan internet. PHP, Composer, dan Node berjalan di dalam Docker.

```sh
git clone https://github.com/daffaarigoh/warung-pos.git
cd warung-pos
docker compose up -d
docker compose ps
```

Buka [localhost:8080](http://localhost:8080) setelah status app menjadi healthy. Compose membuat `.env` yang diabaikan Git, mengisi kunci aplikasi dan kata sandi database acak, memasang dependensi, membangun tampilan, menjalankan migrasi, dan menyalakan Horizon. Container setup dan assets berhenti setelah tugasnya selesai.

Pantau proses dengan `docker compose logs -f setup assets app horizon`. Gunakan `docker compose down` untuk berhenti tanpa menghapus data. Simpan .env selama volume database masih dipakai. Jika Dockerfile berubah, jalankan `docker compose up -d --build`.

## Membuka warung

Instalasi baru masih kosong. Halaman pertama meminta nama warung, cabang pertama, dan akun pemilik. Halaman ini hanya bisa dipakai sekali, jadi buka warungnya sebelum alamatnya dibagikan. Setelah itu, sebagai pemilik:

1. **Produk & stok**: tambah produk, lalu catat barang yang ada di rak lewat **Catat stok**. Kategori baru bisa dibuat dari formulir produk.
2. **Tim & cabang**: buat akun kasir dan kepala cabang.
3. **Toko**: unggah gambar QRIS milik toko. Browser membaca kodenya, dan server memeriksa checksum-nya. Gambarnya sendiri tidak diunggah.

Kasir masuk, menghitung uang di laci, lalu memilih **Buka shift**. F2 untuk mencari produk, pemindai USB diikuti Enter untuk menambah barang, dan F9 untuk membayar. Setelah penjualan, **Cetak** mencetak struk di kertas 58 mm.

Isi `SESSION_SECURE_COOKIE=true` dan `APP_URL` di `.env` kalau warung sudah berjalan di balik HTTPS. Nominal memakai rupiah bulat, dan hari laporan mengikuti zona waktu Jakarta.

## Alur penjualan

```mermaid
flowchart TD
    A[Konfirmasi pembayaran] --> B[Simpan UUID struk dan stok sementara di IndexedDB]
    B --> C{Terhubung?}
    C -->|Tidak| D[Simpan struk di perangkat]
    D -->|Tersambung kembali| E[Periksa hak kasir dan kunci shift]
    C -->|Ya| E
    E --> F{UUID sudah tercatat?}
    F -->|Struk identik| G[Kembalikan struk lama]
    F -->|Isi berbeda| H[Tolak konflik dan pertahankan salinan lokal]
    F -->|Baru| I[Kunci baris stok dan periksa versi harga]
    I --> J{Stok kurang?}
    J -->|Ya| K[Tandai untuk pemeriksaan fisik]
    K --> L[Simpan penjualan, modal dan pergerakan stok bersama]
    J -->|Tidak| L
    G --> M[Hapus struk lokal setelah konfirmasi server]
    L --> M
    classDef ok fill:#dff5e8,stroke:#16785e,color:#103b31
    classDef attention fill:#fff1d9,stroke:#b76c13,color:#653300
    class G,L,M ok
    class H,K attention
```

Mulai membaca kode dari [Checkout](app/Checkout.php), [Inventory](app/Inventory.php), [antrean offline](resources/js/offline.ts), dan [ekspor](app/ExportSales.php). Aplikasi memakai Laravel 13, PHP 8.5, MySQL 9.7, Redis, Horizon, React 19, TypeScript, Inertia 3 dan Tailwind CSS 4. TanStack Table menangani pengurutan, Recharts menggambar grafik, GSAP menggerakkan warungnya, dan Lucide menyediakan ikon. FrankenPHP menyajikan aplikasinya.

## Tes dan pemeriksaan

Tes browser membutuhkan data contoh. Di database kosong, pilih kata sandimu sendiri (minimal 10 karakter) lalu nyalakan layanan. Data berisi 60 produk dan 60 hari penjualan fiktif. Tanpa `SAMPLE_PASSWORD`, tidak ada data yang ditambahkan.

```sh
export SAMPLE_PASSWORD=pilih-sendiri
docker compose up -d
```

Lalu jalankan berurutan.

```sh
docker compose exec -T app vendor/bin/pint --test
docker compose exec -T app vendor/bin/pest
docker compose run --rm --no-deps assets npm run lint
docker compose run --rm --no-deps assets npm run typecheck
docker compose run --rm --no-deps assets npm run build
docker compose run --rm --no-deps browser npm test
```

Pest 5 membuat ulang database khusus `warung_test` di MySQL asli. Tes konkurensi menjalankan dua proses PHP yang memperebutkan kunci stok. Playwright menggunakan Chromium dan warung yang sedang berjalan. Pengujian menambahkan dua penjualan, membuka dan menutup shift, mengunduh ekspor, serta memperbarui tangkapan layar. Pakai salinan khusus untuk tes. `npm run test:setup` menguji pembukaan pertama dan justru membutuhkan database kosong. Lihat juga [alur CI](.github/workflows/ci.yml).

## Batasan

- Orang pertama yang membuka instalasi baru menjadi pemiliknya.
- Masuk, perubahan shift, dan administrasi memerlukan koneksi. Gunakan satu profil browser khusus dan satu perangkat per shift. Menghapus data situs atau kehilangan perangkat sebelum sinkronisasi dapat menghilangkan transaksi. Jika sesi berakhir, masuk kembali sebagai kasir yang sama.
- Stok offline bersifat sementara. Saat stok negatif, penjualan tetap diterima dan perlu pemeriksaan fisik. UUID yang dipakai ulang dengan isi berbeda ditolak.
- Retur hanya menambah stok. Pembelian tidak otomatis menghitung ulang modal. Ubah modal di editor produk. Transfer mensyaratkan SKU terdaftar pada kedua cabang.
- Kasir menampilkan QRIS statis milik toko. Aplikasi tidak tersambung ke bank, jadi kasir harus memeriksa sendiri uang masuknya. Gerbang pembayaran, pajak, akuntansi lengkap, dan marketplace di luar cakupan.
