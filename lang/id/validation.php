<?php

return [
    'required' => 'Kolom :attribute wajib diisi.',
    'required_if' => 'Lengkapi :attribute.',
    'required_without' => 'Lengkapi :attribute.',
    'integer' => ':attribute harus berupa angka bulat.',
    'unique' => ':attribute sudah digunakan.',
    'exists' => ':attribute tidak ditemukan.',
    'different' => 'Cabang tujuan harus berbeda dari cabang asal.',
    'alpha_dash' => 'Gunakan huruf, angka, tanda hubung, atau garis bawah.',
    'not_in' => 'Nilai :attribute tidak diizinkan.',
    'in' => 'Pilih :attribute yang tersedia.',
    'email' => 'Format email tidak valid.',
    'min' => ['numeric' => 'Nilai :attribute minimal :min.', 'string' => 'Panjang :attribute minimal :min karakter.', 'array' => 'Tambahkan setidaknya :min produk.'],
    'max' => ['numeric' => 'Nilai :attribute maksimal :max.', 'string' => 'Panjang :attribute maksimal :max karakter.', 'array' => 'Maksimal :max produk per struk.'],
    'between' => ['numeric' => 'Nilai :attribute harus antara :min dan :max.'],
    'attributes' => ['password' => 'kata sandi', 'minimum' => 'batas stok', 'price' => 'harga jual', 'cost' => 'modal', 'qty' => 'jumlah unit', 'destination' => 'cabang tujuan', 'amount' => 'nominal', 'name' => 'nama', 'note' => 'catatan', 'branch_id' => 'cabang', 'paid' => 'pembayaran', 'method' => 'metode pembayaran'],
];
