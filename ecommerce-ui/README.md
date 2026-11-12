# ecommerce-ui

Frontend React + Vite untuk demo MVP e-commerce microservices (`product-service`, `cart-service`,
`review-service`, dan `order-service`).

## Menjalankan

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # output ke dist/
npm run preview
```

Backend harus berjalan lebih dulu (`docker compose up` di root repo). Base URL service dapat
dioverride lewat `.env` berdasarkan `.env.example`.

## Routing

| Route | Halaman |
|---|---|
| `/` | Beranda / daftar produk |
| `/products/:id` | Detail produk dan ulasan |
| `/cart` | Keranjang user aktif dan tombol checkout |
| `/orders` | Daftar pesanan user aktif (filter status) |
| `/orders/:id` | Detail pesanan dan pembayaran |
| `*` | Halaman tidak ditemukan |

## Alur checkout

1. Keranjang berisi produk → tombol **Buat pesanan** memanggil `POST /orders` di order-service.
2. order-service menyalin isi keranjang menjadi snapshot pesanan lalu mengosongkan keranjang
   (best effort).
3. UI memuat ulang keranjang, lalu membuka halaman detail pesanan yang baru dibuat.
4. Pesanan `PENDING` dapat dibayar dari daftar atau halaman detail (`PATCH /orders/{id}/pay`).

Kegagalan checkout (keranjang kosong, stok kurang, atau service pendukung mati) ditampilkan apa
adanya dari pesan order-service.

## Struktur

```
src/
├── components/
│   ├── cart/       # ringkasan keranjang, quantity stepper
│   ├── common/     # komponen UI yang dipakai lintas halaman
│   ├── layout/     # Layout, Header, UserSelector, CartBadge
│   ├── product/    # kartu, grid, gambar, rating produk
│   └── review/     # form review
├── config/         # konstanta rute dan data demo
├── context/        # UserContext (pemilih User 1–5) dan CartContext
├── pages/          # satu file per route (termasuk OrdersPage, OrderDetailPage)
├── services/       # base URL dan endpoint tiap microservice
├── styles/         # token desain, global, layout, katalog, keranjang, pesanan
└── utils/          # format Rupiah/tanggal dan konversi gambar
```

## Status

- **Tahap 1:** setup, struktur folder, routing, dan fondasi desain.
- **Tahap 2:** beranda (banner, label Semua Produk, grid produk dengan gambar/placeholder, harga, rating, stok) dan detail produk (dua kolom, informasi, daftar ulasan). Rating dan ulasan diambil dari review-service.
- **Tahap 3:** tambah ke keranjang dengan quantity stepper, badge keranjang dari `total_quantity`, halaman keranjang (ubah jumlah, hapus item, kosongkan, total), dan form review.
- **Tahap 4:** CORS cart-service dan review-service diaktifkan untuk origin frontend.
- **Tahap 5:** integrasi order-service: checkout dari keranjang, daftar pesanan dengan filter status, detail pesanan, dan pembayaran. CORS order-service diaktifkan untuk origin frontend.

Origin yang diizinkan secara default: `http://localhost:5173`, `http://127.0.0.1:5173`, `http://localhost:4173`, `http://127.0.0.1:4173`. Untuk pengembangan lokal, semua port `localhost`/`127.0.0.1` juga diizinkan; origin lain dapat ditambahkan lewat `CORS_ALLOWED_ORIGINS` (dipisahkan koma) di masing-masing service. Vite dikonfigurasi `strictPort: true` agar tidak berpindah port diam-diam.

## Environment variable

| Variabel | Default | Keterangan |
|---|---|---|
| `VITE_PRODUCT_API_URL` | `http://localhost:3000` | product-service |
| `VITE_CART_API_URL` | `http://localhost:3001` | cart-service |
| `VITE_REVIEW_API_URL` | `http://localhost:3002` | review-service |
| `VITE_ORDER_API_URL` | `http://localhost:3003` | order-service |
