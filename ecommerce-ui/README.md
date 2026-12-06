# ecommerce-ui

Frontend React + Vite untuk demo MVP e-commerce microservices (`product-service`, `cart-service`,
`review-service`, dan `order-service`). Semua request API melewati **API Gateway** di
`http://localhost:8080`.

## Menjalankan

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # output ke dist/
npm run preview
```

Backend dan gateway harus berjalan lebih dulu (`docker compose up` di root repo). Base URL API
dapat dioverride lewat `.env` berdasarkan `.env.example`.

## API Gateway

Frontend tidak lagi memanggil service individual. `src/services/api.js` memakai satu variabel
`VITE_API_URL` dan seluruh endpoint dibentuk dari base URL tersebut:

| Aksi UI | Endpoint gateway |
|---|---|
| Login | `POST /auth/login` |
| Profil pemilik token | `GET /auth/me` |
| Beranda / katalog | `GET /catalog` (produk + rating dalam satu request) |
| Detail produk | `GET /products/{id}` |
| Hapus produk (admin) | `DELETE /products/{id}` |
| Daftar ulasan produk | `GET /reviews/product/{id}` |
| Keranjang | `GET/POST /carts`, `PUT/DELETE /carts/items/{id}`, `DELETE /carts/{userId}` |
| Pesanan | `GET/POST /orders`, `GET /orders/{id}`, `PATCH /orders/{id}/pay` |

Token login disimpan di `localStorage` dan ditempel otomatis oleh `request()` di
`src/services/api.js` sebagai `Authorization: Bearer <token>`. Jawaban `401` untuk request yang
membawa token akan menghapus sesi dan menampilkan pesan di halaman login. Halaman keranjang dan
pesanan dijaga `RequireAuth`.

`GET /catalog` menggabungkan data product-service dan review-service di gateway. Bila
review-service mati, produk tetap tampil dengan label rating tidak tersedia.

## Routing

| Route | Halaman |
|---|---|
| `/` | Beranda / daftar produk (publik) |
| `/products/:id` | Detail produk dan ulasan (publik) |
| `/login` | Halaman masuk |
| `/cart` | Keranjang user aktif (butuh login) |
| `/orders` | Daftar pesanan user aktif dengan filter status (butuh login) |
| `/orders/:id` | Detail pesanan dan pembayaran (butuh login) |
| `*` | Halaman tidak ditemukan |

Akun demo: `budi`, `siti`, atau `admin`, semuanya dengan password `rahasia123`.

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
├── auth/           # tokenStore, AuthContext, AuthProvider (login/logout/sesi)
├── components/
│   ├── auth/       # RequireAuth (penjaga halaman)
│   ├── cart/       # ringkasan keranjang, quantity stepper
│   ├── common/     # komponen UI yang dipakai lintas halaman
│   ├── layout/     # Layout, Header, Footer, CartBadge
│   ├── product/    # kartu, grid, gambar, rating produk
│   └── review/     # form review
├── config/         # konstanta rute
├── context/        # CartContext
├── pages/          # satu file per route (beranda, detail, login, keranjang, pesanan)
├── services/       # base URL, token, dan endpoint product/cart/review/order/auth
├── styles/         # token desain, global, layout, halaman, dan auth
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
- **Tahap 9:** seluruh request API diarahkan ke API Gateway (`VITE_API_URL`), dan beranda memakai `GET /catalog` sehingga produk + rating didapat dalam satu request.

CORS kini dipusatkan di API Gateway melalui `CORS_ORIGIN`. Origin default:
`http://localhost:5173`, `http://127.0.0.1:5173`, `http://localhost:4173`, dan
`http://127.0.0.1:4173`; saat development, semua port `localhost`/`127.0.0.1` juga diizinkan.
Vite dikonfigurasi `strictPort: true` agar tidak berpindah port diam-diam.

## Environment variable

| Variabel | Default | Keterangan |
|---|---|---|
| `VITE_API_URL` | `http://localhost:8080` | base URL API Gateway untuk seluruh request |
