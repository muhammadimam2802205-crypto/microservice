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
| `/cart` | Keranjang user aktif (lanjut belanja, kosongkan keranjang) |
| `*` | Halaman tidak ditemukan |

## Order-service

UI **tidak** memakai order-service. Halaman pesanan sudah dihapus; keranjang hanya menyediakan
**Lanjut belanja** dan **Kosongkan keranjang**.

Pembuatan, daftar, detail, dan pembayaran pesanan tetap tersedia lewat API order-service dan
dapat didemokan dengan `curl`/Postman:

| Endpoint | Fungsi |
|---|---|
| `POST /orders` | Membuat pesanan dari isi keranjang |
| `GET /orders/user/{userId}` | Daftar pesanan user (filter `?status=PENDING\|PAID`) |
| `GET /orders/{id}` | Detail pesanan |
| `PATCH /orders/{id}/pay` | Membayar pesanan `PENDING` |

`POST /orders` menyalin isi keranjang menjadi snapshot pesanan lalu mengosongkan keranjang
(best effort).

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
├── pages/          # satu file per route (beranda, detail produk, keranjang)
├── services/       # base URL dan endpoint product/cart/review
├── styles/         # token desain, global, layout, beranda, katalog, keranjang, ulasan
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

Origin yang diizinkan secara default: `http://localhost:5173`, `http://127.0.0.1:5173`, `http://localhost:4173`, `http://127.0.0.1:4173`. Untuk pengembangan lokal, semua port `localhost`/`127.0.0.1` juga diizinkan; origin lain dapat ditambahkan lewat `CORS_ALLOWED_ORIGINS` (dipisahkan koma) di masing-masing service. Vite dikonfigurasi `strictPort: true` agar tidak berpindah port diam-diam.

## Environment variable

| Variabel | Default | Keterangan |
|---|---|---|
| `VITE_PRODUCT_API_URL` | `http://localhost:3000` | product-service |
| `VITE_CART_API_URL` | `http://localhost:3001` | cart-service |
| `VITE_REVIEW_API_URL` | `http://localhost:3002` | review-service |
