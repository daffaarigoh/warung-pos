# Keputusan teknis Warung POS

## 1. Satu aplikasi dengan dua jenis permintaan

Laravel menangani sesi, otorisasi, dan halaman Inertia. React mengambil data operasional lewat JSON. Jalur ini memudahkan kasir mengirim ulang satu struk tanpa memuat ulang halaman. Konsekuensinya, perubahan bentuk JSON juga membutuhkan pembaruan tipe TypeScript dan tes browser.

## 2. Tulis ke perangkat dahulu

Kasir harus masuk dan membuka shift saat online. Saat pembayaran selesai, satu transaksi Dexie menulis struk ke IndexedDB dan mengurangi perkiraan stok lokal. Saat jaringan kembali, halaman mencoba mengirim antrean menurut waktu penjualan. Service worker menyimpan aset dan halaman kasir untuk memuat ulang di perangkat yang sama. Data terikat pada identitas pengguna dan cabang.

Kelemahannya, browser harus dibuka kembali agar sinkronisasi berjalan. Menghapus data situs atau kehilangan perangkat sebelum sinkronisasi dapat menghilangkan struk. Gunakan satu perangkat khusus per shift dan jangan berbagi profil browser.

## 3. Satu UUID untuk satu pembayaran

Perangkat membuat UUID sekali, lalu memakainya lagi saat respons server hilang. Server mengunci shift, mencari UUID, dan membandingkan isi transaksi dengan sidik jari permintaan pertama. UUID sama dan isi sama mengembalikan hasil terdahulu. Isi berbeda menghasilkan konflik. Indeks unik MySQL menjadi pengaman terakhir.

Penyimpanan ID ini menambah ukuran indeks. Dua klik yang benar-benar membuat dua UUID berbeda tetap dianggap dua penjualan.

## 4. Kartu stok dan saldo dalam satu transaksi

Setiap perubahan menghasilkan baris bertanda positif atau negatif di stock_movements. Saldo pada branch_products mempercepat tampilan katalog. Keduanya ditulis di transaksi MySQL yang sama. Transfer memakai dua pergerakan dengan referensi sama. Urutan kunci baris selalu mengikuti ID agar dua transfer berlawanan arah tidak saling menunggu tanpa perlu.

Semua jalur tulis harus menjaga aturan ini. Tes membandingkan total gerakan dengan saldo tersimpan. Saat dua kasir mengakses barang terakhir, salah satunya mungkin harus menunggu.

## 5. Barang sudah diserahkan, penjualan tetap sah

Jika jumlah di server lebih kecil dari yang telah terjual, transaksi tetap diterima. Stok boleh negatif dan struk diberi tanda untuk diperiksa. Kepala cabang memeriksa fisik, mencatat penyesuaian dengan keterangan bila perlu, kemudian menandai struk sudah diperiksa. Menutup tanda tidak mengubah stok.

Konsekuensinya, nilai di layar bisa berbeda dari barang fisik sampai pemeriksaan selesai. Transfer tetap menolak jumlah yang melebihi saldo.

## 6. Harga dan modal berdasarkan versi

Mengubah harga menambah versi baru. Perangkat membawa ID versi dan harga jual yang terlihat saat itu. Server mencari modal sendiri, memastikan versi milik produk dan cabang yang sesuai, lalu menyalin kedua angka ke baris penjualan. Semua nilai uang memakai rupiah bulat. Laba kotor dihitung dari selisih harga jual dan modal dikali jumlah.

Versi lama memakan ruang dan masih bisa digunakan saat perangkat tertinggal pembaruan. Ini bukan perhitungan harga pokok FIFO. Pembelian mencatat unit masuk dan perubahan modal dilakukan di formulir produk.

## 7. Pisahkan ekspor dari pembayaran

Permintaan pemilik membuat catatan ekspor. Redis menampung pekerjaan dan Horizon menjalankannya. Hasil CSV disimpan di penyimpanan privat dan hanya pemilik yang meminta dapat mengunduhnya. Halaman memeriksa status sampai berkas siap.

Redis dan worker perlu dipantau. Data ekspor mengikuti keadaan saat pekerjaan berjalan sehingga transaksi yang baru tersinkron bisa ikut tercatat.

## 8. Pemilik pertama dibuat di browser

Instalasi baru tidak memiliki akun bawaan. Halaman pembuka membuat satu baris di tabel store dengan ID tetap, bersama cabang dan akun pemilik, dalam satu transaksi. Permintaan kedua ditolak oleh kunci utama tabel. Akun bawaan dengan sandi yang tertulis di dokumentasi mudah lupa diganti.

Konsekuensinya, orang pertama yang membuka alamat itu menjadi pemilik. Buka warungnya sebelum alamatnya dibagikan.

## 9. QRIS statis milik toko

Pemilik mengunggah gambar QRIS dari banknya. Browser membaca teks kodenya, server memeriksa format dan CRC-16, lalu kasir menggambar ulang kode itu tanpa internet. Kasir memastikan uang masuk di aplikasi bank sebelum menekan **Uang sudah masuk**.

Aplikasi tidak tahu apakah pembayaran benar-benar terjadi. Pemeriksaan otomatis membutuhkan kerja sama dengan penyedia pembayaran dan koneksi internet, sehingga tidak bisa dipakai saat offline.
