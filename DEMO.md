# DEMO.md — Panduan Demo Proyek

Panduan ini dipakai untuk **mendemokan sistem e-commerce microservices** (4 service + 4 database
+ 1 frontend opsional) sekaligus menjelaskan **kode, folder, dan file** di dalamnya.

Durasi yang disarankan: **10–15 menit** (5 menit penjelasan struktur, 7 menit demo alur,
3 menit error/troubleshooting).

---

## 1. Ringkasan yang perlu disampaikan di awal

> "Proyek ini adalah sistem e-commerce sederhana dengan arsitektur microservices. Ada empat
> service yang berdiri sendiri, masing-masing punya database sendiri: product, cart, review,
> dan order. Tidak ada API Gateway — frontend React memanggil tiap service lewat HTTP. Fokus
> pengerjaan UTS ada di `order-service`: checkout dari keranjang, daftar pesanan, detail, dan
> pembayaran."

Poin penting:

- Setiap service punya **database terpisah** (polyglot persistence): MySQL, PostgreSQL, MongoDB.
- Komunikasi antar service memakai **HTTP JSON**, bukan akses database bersama.
- `order-service` **tidak menyimpan harga/nama produk sebagai referensi**, tetapi sebagai
  **snapshot** di `order_items`.
- Semua service dijalankan dengan **satu `docker compose up`**.

---

## 2. Arsitektur & port

```
Browser (ecommerce-ui :5173)
   │
   ├──▶ product-service  :3000  Node.js/Express ──▶ product-db (MySQL 8)      :3306
   ├──▶ cart-service     :3001  Laravel/PHP      ──▶ cart-db    (PostgreSQL)   :5432
   ├──▶ review-service   :3002  Flask/Python     ──▶ review-db  (MongoDB)      :27017
   └──▶ order-service    :3003  Laravel/PHP      ──▶ order-db   (MySQL 8)      :3307
                                     │
                                     ├── GET /carts/{userId}     → cart-service
                                     ├── DELETE /carts/{userId}  → cart-service
                                     └── GET /products/{id}      → product-service
```

| Service | Folder | Port host | Teknologi | Database |
|---|---|---|---|---|
| product-service | `product-service/` | 3000 | Node.js / Express | `product-db` MySQL |
| cart-service | `cart-service/` | 3001 | Laravel 13 / PHP 8.4 | `cart-db` PostgreSQL |
| review-service | `review-service/` | 3002 | Python / Flask | `review-db` MongoDB |
| order-service | `order-service/` | 3003 | Laravel 13 / PHP 8.4 | `order-db` MySQL (host 3307) |
| ecommerce-ui | `ecommerce-ui/` | 5173 | React 19 + Vite | — (memanggil API) |

> **Catatan demo:** order-service memakai `apiPrefix: ''`, jadi endpoint-nya **tanpa `/api`**:
> `http://localhost:3003/orders`, bukan `/api/orders`.

---

## 3. Peta folder & file

### 3.1 Root repo

| Path | Isi / fungsi |
|---|---|
| `docker-compose.yml` | Orkestrasi 8 container: 4 service + 4 database, env, port, volume, healthcheck |
| `README.md` | Dokumentasi lengkap proyek dan kontrak API |
| `DEMO.md` | Panduan demo ini |
| `database/init.sql` | Skema tabel `products` + 10 produk seed (gambar placeholder 1×1) |
| `database/product-images.sql` | `UPDATE` kolom `image` dengan Base64 foto asli; dijalankan setelah `init.sql` |
| `product-images/` | Arsip gambar produk: mentah (lokal) dan `processed/` 800×800 (sumber SQL) |
| `ecommerce-ui/` | Frontend React + Vite (opsional, dijalankan manual) |
| `order-service/` | **Fokus UTS** — checkout, daftar, detail, pembayaran |
| `cart-service/` | Keranjang belanja |
| `product-service/` | Katalog produk + gambar Base64 |
| `review-service/` | Ulasan & rating produk |

### 3.2 `order-service/` — file yang paling penting dijelaskan

| File | Peran |
|---|---|
| `routes/api.php` | Daftar endpoint: `/health`, `/orders`, `/orders/{id}`, `/orders/user/{userId}`, `/orders/{id}/pay` |
| `bootstrap/app.php` | `apiPrefix: ''`, handler 404 JSON, dan render error JSON |
| `app/Http/Controllers/OrderController.php` | Hanya menerjemahkan HTTP ↔ service: status code, message, logging error |
| `app/Http/Requests/StoreOrderRequest.php` | Validasi `user_id` saat checkout → 422 |
| `app/Http/Requests/ListOrdersRequest.php` | Validasi filter `?status=` (hanya `PENDING`/`PAID`) |
| `app/Services/OrderService.php` | **Inti logika**: ambil keranjang, cek produk & stok, hitung total, transaksi, snapshot, clear cart |
| `app/Clients/CartServiceClient.php` | HTTP client ke cart-service (timeout 5 detik) |
| `app/Clients/ProductServiceClient.php` | HTTP client ke product-service (timeout 5 detik) |
| `app/Models/Order.php` | Model `orders` + relasi `hasMany(OrderItem)` |
| `app/Models/OrderItem.php` | Model `order_items` + relasi `belongsTo(Order)` |
| `app/Exceptions/*` | Exception bisnis: `EmptyCartException`, `InsufficientStockException`, `OrderNotFoundException`, dst. |
| `database/migrations/*` | Tabel `orders` dan `order_items` |
| `Dockerfile` | PHP 8.4 + `pdo_mysql`; migration retry lalu `php artisan serve` |
| `.dockerignore` | Mengecualikan `vendor/`, `.env`, `tests/`, dll. dari build context |

Pemisahan lapisan yang dijaga:

```
routes/api.php
  └── Controller        (HTTP: status code, message)
        ├── Request     (validasi input)
        ├── Service     (aturan bisnis + transaksi)
        │     ├── Model
        │     └── Client (HTTP ke service lain)
        └── Exception   (pemetaan error 404/409/503/500)
```

Controller **tidak boleh** berisi query atau aturan bisnis; Service **tidak boleh** tahu HTTP.

### 3.3 `cart-service/`

| File | Peran |
|---|---|
| `app/Http/Controllers/CartController.php` | Endpoint keranjang |
| `app/Services/CartService.php` | Tambah/ubah/hapus item, hitung `total_quantity` |
| `app/Services/ProductService.php` | Validasi produk ke product-service saat menambah item |
| `app/Models/CartItem.php` | Model item keranjang + scope `forUser` |
| `config/cors.php` | Origin frontend yang diizinkan (`CORS_ALLOWED_ORIGINS`) |
| `routes/api.php` | `/carts/{userId}`, `/carts`, `/carts/items/{id}` |

### 3.4 `product-service/`

| File | Peran |
|---|---|
| `server.js` | Menyalakan Express di port 3000 |
| `app.js` | Middleware CORS + JSON, route `/products`, health check `/healt` |
| `routes/productRoutes.js` | CRUD produk |
| `controllers/productController.js` | Validasi Base64 gambar (maks. 2 MB), response JSON |
| `models/productModel.js` | Query MySQL (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) |
| `config/db.js` | Connection pool MySQL |
| `.dockerignore` | Mengecualikan `node_modules/`, `.env`, dan file non-runtime dari build context |

### 3.5 `review-service/`

| File | Peran |
|---|---|
| `run.py` | Entry point Flask |
| `app/__init__.py` | Membuat app, CORS, error handler JSON, `/health` |
| `app/routes/review_routes.py` | `/reviews`, `/reviews/product/{id}`, `/reviews/{id}` |
| `app/controllers/review_controller.py` | Handler request/response |
| `app/models/review_model.py` | Operasi MongoDB |
| `app/schemas/review_schema.py` | Validasi rating 1–5 dan komentar ≤ 1000 karakter |
| `app/clients/product_client.py` | Cek produk ada sebelum review disimpan |

### 3.6 `ecommerce-ui/`

| Path | Peran |
|---|---|
| `src/services/api.js` | **Pusat integrasi**: base URL, endpoint, `request()`, error handling |
| `src/context/UserContext.jsx` | User demo 1–5 (disimpan di `localStorage`) |
| `src/context/CartContext.jsx` | State keranjang + refresh |
| `src/pages/HomePage.jsx` | Katalog produk |
| `src/pages/ProductDetailPage.jsx` | Detail produk + ulasan |
| `src/pages/CartPage.jsx` | Keranjang + tombol checkout |
| `src/pages/OrdersPage.jsx` | Daftar pesanan + filter status |
| `src/pages/OrderDetailPage.jsx` | Detail pesanan + pembayaran |
| `src/utils/image.js` | Mengubah Base64 dari API menjadi `data:image/...;base64,...` |
| `src/styles/` | Token desain + styling per halaman |

### 3.7 `database/` dan `product-images/`

| Path | Peran |
|---|---|
| `database/init.sql` | Dibaca MySQL **hanya saat volume database masih kosong** |
| `database/product-images.sql` | Mengganti placeholder dengan foto produk asli |
| `product-images/processed/*.jpg` | Gambar 800×800 sumber Base64 |
| `product-images/README.md` | Penjelasan pipeline gambar dan kenapa tidak menggandakan aset Docker |

---

## 4. Alur kode yang didemokan

### 4.1 Katalog & gambar produk

```
GET /products
  → routes/productRoutes.js
  → controllers/productController.index
  → models/productModel.getAllProducts
  → MySQL: SELECT * FROM products
  → { message, data: [ { ..., image: "<base64>" } ] }
```

Gambar disimpan sebagai **Base64 di kolom `products.image`**. Frontend mengubahnya menjadi
`data:image/jpeg;base64,...` lewat `src/utils/image.js`.

Saat pertama kali database dibuat:

```
database/init.sql            → 10 produk dengan placeholder 1×1
database/product-images.sql  → UPDATE image dengan foto asli 800×800
```

### 4.2 Tambah ke keranjang

```
UI ProductDetailPage
  → POST /carts { user_id, product_id, quantity }
  → CartController::store
  → CartService::addItem
  → ProductService (cek produk ke product-service)
  → INSERT/UPDATE cart_items
```

### 4.3 Checkout — alur utama yang paling penting

```
UI CartPage
  → POST /orders { user_id }
  → StoreOrderRequest (validasi user_id)
  → OrderController::store
  → OrderService::checkout
      1. CartServiceClient::getCart(userId)        GET  cart-service /carts/{userId}
      2. keranjang kosong?                          → EmptyCartException (409)
      3. untuk tiap item:
           ProductServiceClient::getProduct(id)     GET  product-service /products/{id}
           produk tidak ada?                        → ProductUnavailableException (409)
           qty > stok?                              → InsufficientStockException (409)
           hitung unit_price, subtotal, total
      4. DB::transaction:
           INSERT orders        (status PENDING, total_amount)
           INSERT order_items   (snapshot nama, harga, qty, subtotal)
      5. CartServiceClient::clearCart(userId)       DELETE cart-service /carts/{userId}
           gagal? → Log::warning, pesanan tetap 201
  → 201 { message, data: { id, user_id, status, total_amount, items[], ... } }
```

Yang ditunjukkan saat demo:

- **Snapshot**: `order_items.product_name` dan `unit_price` disalin saat checkout, jadi
  perubahan harga produk tidak mengubah pesanan lama.
- **Transaksi**: `orders` + `order_items` disimpan sekaligus; gagal satu → rollback.
- **Best effort**: pengosongan keranjang tidak membatalkan pesanan yang sudah tersimpan.
- **Timeout 5 detik, tanpa retry** agar checkout tidak dobel.

### 4.4 Daftar, detail, dan pembayaran

```
GET /orders/user/{userId}?status=PENDING
  → ListOrdersRequest (validasi status)
  → OrderService::listForUser
  → SELECT ... WHERE user_id = ? [AND status = ?] ORDER BY created_at DESC, id DESC
  → eager load items (menghindari N+1)

GET /orders/{id}
  → OrderService::find → OrderNotFoundException (404) bila tidak ada

PATCH /orders/{id}/pay
  → OrderService::pay
  → status harus PENDING, selain itu OrderNotPayableException (409)
  → UPDATE orders SET status = 'PAID'
```

### 4.5 Frontend

`src/services/api.js` adalah satu-satunya tempat yang tahu URL service:

```js
export const API_BASE = {
  products: 'http://localhost:3000',
  carts:    'http://localhost:3001',
  reviews:  'http://localhost:3002',
  orders:   'http://localhost:3003',
}
```

Semua halaman memakai fungsi seperti `getProducts()`, `addCartItem()`, `checkoutOrder()`,
`getOrders()`, `payOrder()`. Error dari backend (`body.message`) ditampilkan apa adanya.

---

## 5. Persiapan sebelum demo

### 5.1 Nyalakan backend

```bash
# dari root repo
docker compose up --build -d
docker compose ps
```

Tunggu sampai 4 service dan 4 database berstatus `running`/`healthy`. Saat pertama kali,
MySQL menginisialisasi `init.sql` lalu `product-images.sql` (bisa 20–60 detik).

### 5.2 Cek kesehatan service

```bash
curl http://localhost:3000/healt     # product (ejaan memang "healt")
curl http://localhost:3001/carts/1
curl http://localhost:3002/health
curl http://localhost:3003/health
```

### 5.3 Nyalakan frontend

```bash
cd ecommerce-ui
npm install
npm run dev
# buka http://localhost:5173
```

Pilih user demo di header (User 1–5). Gunakan **satu user yang sama** sepanjang demo agar
keranjang dan pesanan konsisten.

### 5.4 Jika ingin mulai dari nol

```bash
docker compose down -v
docker compose up --build -d
```

> `down -v` menghapus semua volume database, lalu seed dijalankan ulang saat container dibuat.

---

## 6. Skenario demo langkah demi langkah

### Langkah 0 — Tunjukkan struktur (1–2 menit)

Buka root repo, tunjukkan:

1. `docker-compose.yml` → 8 service dalam satu network.
2. Empat folder service → masing-masing punya Dockerfile dan database sendiri.
3. `order-service/app/` → `Clients`, `Controllers`, `Exceptions`, `Models`, `Services`.
4. `ecommerce-ui/src/services/api.js` → frontend memanggil service langsung.
5. `database/` dan `product-images/` → jelaskan seed gambar Base64.

Kalimat kunci:

> "Setiap service punya database sendiri. order-service tidak membuka database cart atau
> product; ia memanggil API-nya. Ini yang membuat service bisa diganti/discale terpisah."

### Langkah 1 — Katalog & detail produk (1 menit)

Di UI:

1. Buka **Beranda** → 10 produk tampil dengan foto.
2. Buka salah satu produk → harga, stok, deskripsi, dan daftar ulasan.
3. Tambahkan ulasan (rating + komentar) → daftar ulasan dan rata-rata berubah.

Yang dijelaskan:

- Produk + gambar berasal dari `product-service` (`GET /products`).
- Ulasan berasal dari `review-service` (`GET /reviews/product/{id}`).
- Dua service berbeda, dua database berbeda, dipanggil langsung oleh browser.

### Langkah 2 — Tambah ke keranjang (1 menit)

1. Di halaman detail, atur quantity lalu **Tambah ke keranjang**.
2. Buka **Keranjang** → item, quantity, total.
3. Ubah quantity / hapus item → badge keranjang ikut berubah.

Yang dijelaskan:

- `POST /carts` divalidasi `AddCartItemRequest`.
- `cart-service` mengecek produk ke `product-service` sebelum menyimpan.
- Badge memakai `total_quantity` dari `GET /carts/{userId}`.

### Langkah 3 — Checkout (2 menit)

1. Dari keranjang klik **Buat pesanan**.
2. UI otomatis membuka halaman detail pesanan yang baru dibuat.
3. Tunjukkan status `PENDING`, total, dan item pesanan.

Yang dijelaskan sambil menunjuk kode `OrderService::checkout`:

- Keranjang dibaca dari cart-service.
- Tiap produk diambil dari product-service untuk **nama, harga, stok**.
- Total dihitung, lalu `orders` + `order_items` disimpan dalam **satu transaksi**.
- Keranjang dikosongkan secara **best effort**.

Bukti API (opsional, di terminal):

```bash
curl http://localhost:3003/orders/user/1
```

### Langkah 4 — Daftar pesanan, filter, dan bayar (2 menit)

1. Buka **Pesanan** → daftar pesanan user, terbaru di atas.
2. Coba filter **PENDING** dan **PAID**.
3. Buka detail pesanan → klik **Bayar**.
4. Status berubah menjadi `PAID`; tombol bayar tidak muncul lagi.

Bukti API:

```bash
curl "http://localhost:3003/orders/user/1?status=PENDING"
curl -X PATCH http://localhost:3003/orders/1/pay
```

Yang dijelaskan:

- Filter divalidasi `ListOrdersRequest`; status selain `PENDING`/`PAID` → 422.
- `pay` hanya mengizinkan transisi `PENDING → PAID`; selain itu → 409.
- `items` di-eager load agar tidak N+1.

### Langkah 5 — Bukti data tersimpan (1 menit)

```bash
docker compose exec order-db mysql -uappuser -papppassword orderdb \
  -e "SELECT id, user_id, status, total_amount FROM orders ORDER BY id DESC LIMIT 5;"

docker compose exec order-db mysql -uappuser -papppassword orderdb \
  -e "SELECT order_id, product_name, unit_price, quantity, subtotal FROM order_items ORDER BY id DESC LIMIT 5;"
```

Tunjukkan bahwa `order_items` menyimpan **salinan** nama dan harga (snapshot), bukan hanya
`product_id`.

---

## 7. Demo skenario error

Semua error mengembalikan **JSON** dengan `message` (bukan HTML/stack trace), dan detail teknis
hanya muncul saat `APP_DEBUG=true`.

### 7.1 Body tidak valid → 422

```bash
curl -X POST http://localhost:3003/orders \
  -H "Content-Type: application/json" -d '{}'
```

```json
422 { "message": "Data yang dikirim tidak valid", "errors": { "user_id": ["Field user_id wajib diisi"] } }
```

### 7.2 Keranjang kosong → 409

Pastikan keranjang user tersebut kosong, lalu:

```bash
curl -X POST http://localhost:3003/orders \
  -H "Content-Type: application/json" -d '{"user_id": 5}'
```

```json
409 { "message": "Keranjang kosong, tidak ada yang bisa di-checkout" }
```

### 7.3 Stok tidak cukup → 409

Produk 4 (`Monitor Gaming 24 Inch`) punya stok 8. Tambahkan quantity 11:

```bash
curl -X POST http://localhost:3001/carts \
  -H "Content-Type: application/json" \
  -d '{"user_id": 5, "product_id": 4, "quantity": 11}'

curl -X POST http://localhost:3003/orders \
  -H "Content-Type: application/json" -d '{"user_id": 5}'
```

```json
409 { "message": "Stok Monitor Gaming 24 Inch tidak mencukupi: diminta 11, tersedia 8" }
```

Bersihkan lagi:

```bash
curl -X DELETE http://localhost:3001/carts/5
```

### 7.4 Service pendukung mati → 503

```bash
docker compose stop product-services

curl -X POST http://localhost:3003/orders \
  -H "Content-Type: application/json" -d '{"user_id": 1}'

docker compose start product-services
```

```json
503 { "message": "Product service tidak dapat dihubungi, coba lagi nanti" }
```

Bisa diulang dengan `docker compose stop cart-service` → 503 dengan pesan cart service.

### 7.5 Bayar dua kali → 409

```bash
curl -X PATCH http://localhost:3003/orders/1/pay   # pertama: 200
curl -X PATCH http://localhost:3003/orders/1/pay   # kedua: 409
```

```json
409 { "message": "Pesanan berstatus PAID, hanya pesanan PENDING yang dapat dibayar" }
```

### 7.6 ID tidak ada / bukan angka → 404 JSON

```bash
curl http://localhost:3003/orders/99999
curl http://localhost:3003/orders/abc
```

```json
404 { "message": "Pesanan dengan id 99999 tidak ditemukan" }
404 { "message": "Endpoint atau data tidak ditemukan" }
```

---

## 8. Keputusan desain yang bisa ditanyakan penguji

| Pertanyaan | Jawaban singkat | Bukti di kode |
|---|---|---|
| Kenapa harga disalin ke `order_items`? | Supaya pesanan lama tidak berubah saat harga produk berubah (snapshot) | `OrderService::checkout()` |
| Bagaimana mencegah pesanan setengah jadi? | `DB::transaction` menyimpan order + item sekaligus | `OrderService::checkout()` |
| Kenapa keranjang tidak dikosongkan dalam transaksi? | Keranjang ada di service/database lain; kalau clear gagal, pesanan tetap sah dan hanya dicatat warning | `try/catch` + `Log::warning` |
| Kenapa tidak ada retry? | Retry checkout berisiko membuat pesanan ganda | `Clients/*` timeout 5 detik |
| Kenapa tidak ada `/api`? | Mengikuti kontrak service yang sudah ada; `apiPrefix: ''` | `bootstrap/app.php` |
| Bagaimana error 503 dibedakan dari 409? | 409 = kesalahan bisnis (stok/kosong), 503 = service lain tidak bisa dihubungi | `OrderController::store` |
| Kenapa items di-eager load? | Menghindari N+1 saat daftar/detail pesanan | `OrderService::find/listForUser/pay` |

Keterbatasan yang jujur disampaikan: tanpa idempotency key, stok tidak dikurangi, tanpa
autentikasi, tanpa pagination, dan tanpa automated test.

---

## 9. Troubleshooting saat demo

| Gejala | Penyebab umum | Solusi |
|---|---|---|
| UI kosong / "Tidak dapat menghubungi layanan" | Backend belum siap atau CORS | Cek `docker compose ps`, cek `CORS_ALLOWED_ORIGINS`, buka DevTools → Network |
| `docker compose up` lama di product-db | Inisialisasi MySQL + seed Base64 | Tunggu; cek `docker compose logs -f product-db` |
| Perubahan `init.sql` tidak muncul | Script init hanya jalan saat volume kosong | `docker compose down -v` lalu `up --build` |
| Gambar produk kotak/placeholder | `product-images.sql` belum dijalankan | Reset volume, atau jalankan SQL manual di container |
| Order 500 / migration gagal | order-db belum siap | Lihat `docker compose logs -f order-service`; image punya retry migration 20× |
| Port sudah dipakai | Service lokal lain di 3000–3003/5173 | Hentikan proses tersebut atau ubah mapping port |
| CORS error di browser | Origin tidak terdaftar | Semua port `localhost`/`127.0.0.1` sudah diizinkan; untuk origin lain tambahkan ke `CORS_ALLOWED_ORIGINS` lalu restart service |
| `GET /api/orders` 404 | order-service tanpa prefix `/api` | Gunakan `http://localhost:3003/orders` |
| Build product-service membengkak | File non-runtime ikut ter-copy | `node_modules/` dan `.env` sudah dikecualikan lewat `product-service/.dockerignore` |

Perintah diagnosis cepat:

```bash
docker compose ps
docker compose logs --tail=80 order-service
docker compose logs --tail=80 product-db
curl -i http://localhost:3003/health
```

---

## 10. Checklist sebelum presentasi

- [ ] `docker compose up --build -d` selesai, semua container `running`.
- [ ] Empat health check merespons 200.
- [ ] `ecommerce-ui` berjalan di port 5173.
- [ ] User demo sudah dipilih dan keranjang dalam kondisi yang diinginkan.
- [ ] Sudah tahu pesanan mana yang masih `PENDING` untuk demo pembayaran.
- [ ] Siapkan satu terminal untuk curl dan satu untuk `docker compose logs`.
- [ ] Cadangan: kalau UI bermasalah, demo tetap bisa lewat curl (bagian 6–7).

---

## 11. Ringkasan satu menit untuk penutup

> "Empat service dengan database masing-masing, dijalankan satu compose. order-service
> melakukan checkout dengan membaca cart-service, memvalidasi produk dan stok ke
> product-service, lalu menyimpan order + item dalam satu transaksi sebagai snapshot.
> Semua error bisnis dipetakan eksplisit ke 409, kesalahan input ke 422, dan service yang
> tidak bisa dihubungi ke 503. Frontend React memakai keempat API langsung tanpa gateway."
