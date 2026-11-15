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
| `/cart` | Keranjang user aktif (checkout, lanjut belanja, kosongkan keranjang) |
| `/orders` | Daftar pesanan user aktif dengan filter status |
| `/orders/:id` | Detail pesanan dan pembayaran |
| `*` | Halaman tidak ditemukan |

## Order-service

UI terhubung ke order-service untuk alur pesanan lengkap:

| Aksi UI | Endpoint |
|---|---|
| **Buat pesanan** di halaman keranjang | `POST /orders` |
| Halaman **Pesanan** | `GET /orders/user/{userId}` (filter `?status=PENDING\|PAID`) |
| Halaman detail pesanan | `GET /orders/{id}` |
| Tombol **Bayar** / **Bayar sekarang** | `PATCH /orders/{id}/pay` |

`POST /orders` menyalin isi keranjang menjadi snapshot pesanan lalu mengosongkan keranjang
(best effort). Setelah checkout, UI membuka detail pesanan dan menyegarkan badge keranjang.

## Struktur

```
src/
├── components/
│   ├── cart/       # ringkasan keranjang, quantity stepper
│   ├── common/     # komponen UI yang dipakai lintas halaman
│   ├── layout/     # Layout, Header, Footer, UserSelector, CartBadge
│   ├── product/    # kartu, grid, gambar, rating produk
│   └── review/     # form review
├── config/         # konstanta rute dan data demo
├── context/        # UserContext (pemilih User 1–5) dan CartContext
├── pages/          # satu file per route (beranda, detail produk, keranjang, pesanan)
├── services/       # base URL dan endpoint product/cart/review/order
├── styles/         # token desain, global, layout, beranda, katalog, keranjang, pesanan, ulasan
└── utils/          # format Rupiah/tanggal dan konversi gambar
```

## Status

- **Tahap 1:** setup, struktur folder, routing, dan fondasi desain.
- **Tahap 2:** beranda (banner, label Semua Produk, grid produk dengan gambar/placeholder, harga, rating, stok) dan detail produk (dua kolom, informasi, daftar ulasan). Rating dan ulasan diambil dari review-service.
- **Tahap 3:** tambah ke keranjang dengan quantity stepper, badge keranjang dari `total_quantity`, halaman keranjang (ubah jumlah, hapus item, kosongkan, total), dan form review.
- **Tahap 4:** CORS cart-service dan review-service diaktifkan untuk origin frontend.
- **Tahap 5:** integrasi order-service di UI: daftar pesanan dengan filter status, detail pesanan, dan pembayaran.
- **Tahap 6:** penyederhanaan halaman keranjang (hanya lanjut belanja dan kosongkan keranjang), penambahan footer, serta penghapusan section rekomendasi dan promo.
- **Tahap 7:** penghapusan halaman pesanan dari UI. Order-service tetap tersedia dan didemokan lewat API.
- **Tahap 8:** integrasi kembali order-service ke UI: tombol **Buat pesanan** di keranjang, halaman daftar pesanan dengan filter status, detail pesanan, dan pembayaran `PENDING` → `PAID`.

Origin yang diizinkan secara default: `http://localhost:5173`, `http://127.0.0.1:5173`, `http://localhost:4173`, `http://127.0.0.1:4173`. Untuk pengembangan lokal, semua port `localhost`/`127.0.0.1` juga diizinkan; origin lain dapat ditambahkan lewat `CORS_ALLOWED_ORIGINS` (dipisahkan koma) di masing-masing service. Vite dikonfigurasi `strictPort: true` agar tidak berpindah port diam-diam.

## Environment variable

| Variabel | Default | Keterangan |
|---|---|---|
| `VITE_PRODUCT_API_URL` | `http://localhost:3000` | product-service |
| `VITE_CART_API_URL` | `http://localhost:3001` | cart-service |
| `VITE_REVIEW_API_URL` | `http://localhost:3002` | review-service |
| `VITE_ORDER_API_URL` | `http://localhost:3003` | order-service |
