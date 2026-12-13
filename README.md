<div align="center">

#  Muhammad Imam Al Ma'ruf

## NIM: 2401161010

---

# UTS Microservices — Order Service & API Gateway

Repositori ini berisi implementasi **order-service** (Laravel 13 / PHP 8.4) sebagai bagian dari
sistem microservices e-commerce bersama product-service, cart-service, dan review-service.
Ditambahkan pula **API Gateway** (Node.js / Express) sebagai satu pintu masuk seluruh API.

Fokus pengerjaan UTS ada pada **order-service**: checkout dari keranjang, detail pesanan,
daftar pesanan per user (dengan filter status), dan pembayaran pesanan. Service lain dipakai
apa adanya sesuai kontrak yang sudah ada dan **tidak diubah perilakunya**.

API Gateway menggabungkan keempat service di belakang port **8080**, memusatkan CORS, dan
menyediakan endpoint agregasi **`GET /catalog`** (produk + rating). Audit lengkap sebelum
integrasi ada di [`docs/API_GATEWAY_AUDIT.md`](docs/API_GATEWAY_AUDIT.md).

Selain itu tersedia **`ecommerce-ui`** (React + Vite) sebagai frontend demo opsional yang
kini hanya berkomunikasi dengan API Gateway.

---
</div>

## 1. Arsitektur

### 1.1 Gambaran sistem

```
                          ┌──────────────────────────────────────┐
   Client (UI/curl)       │            API Gateway :8080         │
   ──────────────────────▶│ Express 5 + http-proxy-middleware v3 │
                          │ CORS terpusat · GET /catalog         │
                          └───┬──────────┬──────────┬─────────┬──┘
                              │          │          │         │
                  /products   │ /carts   │ /reviews │ /orders │
                              ▼          ▼          ▼         ▼
                     ┌────────────┐ ┌───────────┐ ┌────────────┐ ┌─────────────┐
                     │  product   │ │   cart    │ │   review   │ │    order    │
                     │  service   │ │  service  │ │  service   │ │   service   │
                     │   :3000    │ │   :3001   │ │   :3002    │ │    :3003    │
                     └─────┬──────┘ └─────┬─────┘ └─────┬──────┘ └──────┬──────┘
                           │              │             │               │
                     ┌─────▼──────┐ ┌─────▼─────┐ ┌─────▼──────┐ ┌──────▼──────┐
                     │ product-db │ │  cart-db  │ │ review-db  │ │  order-db   │
                     │  MySQL 8   │ │Postgres 16│ │ MongoDB 7  │ │   MySQL 8   │
                     └────────────┘ └───────────┘ └────────────┘ └─────────────┘

Komunikasi internal (tidak lewat gateway):
  cart-service, review-service, order-service ──GET /products/{id}──▶ product-service
  order-service ──GET/DELETE /carts/{userId}──▶ cart-service
```

**5 service + 4 database**, semuanya dijalankan oleh satu `docker-compose.yml` di root:

| Service | Port host | Teknologi | Database |
|---|---|---|---|
| `gateway` | **8080** | Node.js 22 / Express 5 | — (agregasi & proxy) |
| `product-services` | 3000 | Node.js / Express | `product-db` — MySQL 8 (3306) |
| `cart-service` | 3001 | Laravel | `cart-db` — PostgreSQL 16 (5432) |
| `review-service` | 3002 | Python / Flask | `review-db` — MongoDB 7 (27017) |
| `order-service` | **3003** | Laravel / PHP 8.4 | `order-db` — MySQL 8 (host **3307**) |

> Port `3000`–`3003` sengaja **tetap dibuka** untuk debugging langsung dan rollback.
> Penggunaan normal (frontend maupun demo) sebaiknya lewat gateway `:8080`.

### 1.2 Lapisan order-service

```
routes/api.php
  └── app/Http/Controllers/OrderController.php   (HTTP: status code, message, errorResponse)
        ├── app/Http/Requests/*                  (validasi; ApiFormRequest → 422 JSON)
        ├── app/Services/OrderService.php        (logika bisnis, transaksi, eager loading)
        │     ├── app/Models/Order.php           (hasMany items)
        │     ├── app/Models/OrderItem.php       (belongsTo order)
        │     ├── app/Clients/ProductServiceClient.php
        │     └── app/Clients/CartServiceClient.php
        └── app/Exceptions/*                     (exception kasus bisnis & kegagalan service)
```

Aturan yang dijaga: **controller tanpa query/aturan bisnis**, **service tanpa HTTP**,
client HTTP terisolasi di `app/Clients/`.

### 1.3 Alur checkout (`POST /orders`)

1. `StoreOrderRequest` memvalidasi `user_id`.
2. `OrderService::checkout()` mengambil keranjang dari cart-service (`GET /carts/{userId}`).
3. Keranjang kosong → `409`.
4. Untuk setiap item, ambil produk (`GET /products/{id}`):
   - produk tidak ada → `409` (bukan 503);
   - stok kurang → `409`;
   - service tidak bisa dihubungi / 5xx → `503`.
5. Hitung total dan siapkan **snapshot** (`product_name`, `unit_price`, `quantity`, `subtotal`).
6. `DB::transaction` menyimpan `orders` + `order_items` sekaligus (gagal satu → rollback).
7. Best effort: `DELETE /carts/{userId}`. Bila gagal hanya dicatat `Log::warning`; response tetap `201`.
8. Response `201` berisi pesanan lengkap dengan item.

---

## 2. Menjalankan Sistem

### 2.1 Prasyarat

- Docker Desktop (dengan `docker compose` v2) — **satu-satunya prasyarat** untuk menjalankan
  seluruh sistem.
- Opsional untuk pengembangan lokal tanpa Docker: PHP 8.4 + Composer, Node.js 22, Python 3.

### 2.2 Menjalankan seluruh sistem

```bash
git clone https://github.com/muhammadimam2802205-crypto/microservice.git
cd mi-pdsku

# Build image dan jalankan 9 container (1 gateway + 4 service + 4 database)
docker compose up --build
```

Tidak perlu mengisi `APP_KEY` secara manual: seluruh environment variable penting sudah diisi di
`docker-compose.yml` (termasuk `APP_KEY` demo untuk cart-service dan order-service). Satu hal
yang wajib disiapkan adalah secret JWT untuk gateway:

```bash
cp .env.example .env
# isi JWT_SECRET dengan hasil: node -p "require('crypto').randomBytes(32).toString('hex')"
docker compose up --build
```

Tanpa `JWT_SECRET`, Docker Compose berhenti dengan pesan yang jelas. File `.env` tidak
di-commit; `.env.example` hanya berisi nama variabelnya.

**Hanya gateway yang membuka port ke host.** Port `3000`–`3003` dan port database tidak lagi
dipetakan di `docker-compose.yml`, sehingga service hanya bisa dipanggil dari jaringan internal
Docker. Ini yang membuat header identitas `X-User-Id`/`X-User-Role` dari gateway tidak bisa
dipalsukan dari luar.

**Migrasi berjalan otomatis.** Image order-service menjalankan `php artisan migrate --force`
dengan retry terbatas (maksimal 20 percobaan × 3 detik) sebelum `php artisan serve`.
Database product diinisialisasi otomatis dari `database/init.sql`, lalu
`database/product-images.sql` mengganti gambar placeholder 1×1 dengan foto produk asli
(keduanya di-mount ke `/docker-entrypoint-initdb.d` dan dijalankan berurutan). Kedua script
hanya dijalankan saat volume `product-db-data` masih kosong; lihat
[`product-images/README.md`](product-images/README.md) untuk pipeline gambarnya.

### 2.3 URL tiap service

| Service | URL | Cek cepat |
|---|---|---|
| **API Gateway** | **http://localhost:8080** | `curl http://localhost:8080/health` |
| ecommerce-ui (opsional) | http://localhost:5173 | `npm run dev` di folder `ecommerce-ui` |
| product-service | `http://product-services:3000` | hanya dari jaringan Docker |
| cart-service | `http://cart-service:3001` | hanya dari jaringan Docker |
| review-service | `http://review-service:3002` | hanya dari jaringan Docker |
| order-service | `http://order-service:3003` | hanya dari jaringan Docker |

> **Catatan penting:** `order-service` didaftarkan dengan `apiPrefix: ''`, sehingga endpoint
> **tanpa** awalan `/api`. Gunakan `http://localhost:8080/orders` (lewat gateway), bukan
> `/api/orders`. Port service yang lama (`3000`–`3003`) sengaja ditutup agar gateway menjadi
> satu-satunya pintu masuk.

### 2.4 Melihat status & log

```bash
docker compose ps
docker compose logs -f gateway
docker compose logs -f order-service
```

### 2.5 Reset data

```bash
# Hentikan semua container dan hapus volume database (data kembali bersih)
docker compose down -v

# Nyalakan lagi dari nol
docker compose up --build
```

`docker compose down -v` menghapus **seluruh** data: pesanan, keranjang, produk (akan di-seed
ulang dari `database/init.sql` saat product-db dibuat ulang), dan review.

### 2.6 Frontend ecommerce-ui (opsional)

`ecommerce-ui/` adalah frontend React + Vite yang seluruh request API-nya melewati API Gateway.
Frontend tidak dijalankan oleh compose; jalankan setelah backend dan gateway siap:

```bash
cd ecommerce-ui
npm install
npm run dev      # http://localhost:5173
```

Halaman yang tersedia: katalog, detail produk + ulasan, keranjang, daftar pesanan, dan detail
pesanan. Panduan demo langkah demi langkah (login, 401/403, hak admin) ada di
[`DEMO-AUTH.md`](DEMO-AUTH.md). Beranda memakai `GET /catalog` sehingga produk beserta rating
diterima dalam satu request. Checkout di halaman keranjang memanggil `POST /orders`, lalu pesanan dapat dibayar dan
dipantau dari halaman **Pesanan**. Base URL gateway dapat dioverride lewat `VITE_API_URL` di
`.env` (lihat `ecommerce-ui/.env.example`). Detail alur dan struktur ada di
`ecommerce-ui/README.md`.

CORS dipusatkan di gateway lewat `CORS_ORIGIN`; origin Vite default sudah diizinkan, dan untuk
pengembangan lokal semua port `localhost`/`127.0.0.1` juga diterima. Service individual masih
memiliki konfigurasi CORS sendiri agar pemanggilan langsung untuk debugging tetap bekerja.

---

## 3. Endpoint

### 3.1 Ringkasan endpoint API Gateway

Gateway meneruskan path apa adanya (prefix tidak dipotong), sehingga endpoint service tetap
sama; cukup ganti host/port menjadi `http://localhost:8080`.

| Method | Endpoint | Diteruskan ke | Keterangan |
|---|---|---|---|
| GET | `/health` | gateway | `{"status":"OK","service":"API Gateway"}`, tidak bergantung service lain |
| GET | `/health/dependencies` | gateway | cek product, cart, review, order; `200` bila semua hidup, `503` bila ada yang mati |
| GET | `/health/circuits` | gateway | keadaan circuit breaker tiap service; **khusus admin** |
| GET | `/catalog` | product + review | agregasi produk + rating dalam satu response; publik |
| POST | `/auth/login` | gateway | login username/password, mengembalikan token JWT (rate limit 10/menit) |
| GET | `/auth/me` | gateway | profil pemilik token; butuh `Authorization: Bearer <token>` |
| GET/POST/PUT/DELETE | `/products...` | product-service | GET publik; POST/PUT/PATCH/DELETE hanya admin |
| GET/POST/PUT/DELETE | `/carts...` | cart-service | butuh login; `user_id` di path/body harus milik sendiri |
| GET/POST/PUT/DELETE | `/reviews...` | review-service | GET publik; POST butuh login dan `user_id` milik sendiri |
| GET/POST/PATCH | `/orders...` | order-service | butuh login; `user_id` di path/body harus milik sendiri |
| OPTIONS | semua path | gateway | preflight CORS dijawab gateway |

Akun demo (password sama untuk ketiganya: `rahasia123`):

| Username | Nama | Role | ID |
|---|---|---|---|
| `budi` | Budi Santoso | customer | 1 |
| `siti` | Siti Rahma | customer | 2 |
| `admin` | Admin Toko | admin | 3 |

Aturan akses memakai **default deny**: rute yang tidak tercantum di `gateway/policy.js` ditolak
`404`. Rute publik hanya `GET /products...`, `GET /reviews/product/:id`, `/catalog`, dan `/health...`.

```bash
# Login
curl -X POST http://localhost:8080/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"budi","password":"rahasia123"}'

# Request berikutnya membawa token
curl http://localhost:8080/auth/me -H "Authorization: Bearer <token>"
```

Pemetaan error gateway:

| Kondisi | Status |
|---|---|
| Endpoint tidak dikenal | `404` |
| Service timeout | `504` (proxy & panggilan gateway sendiri) |
| Service mati / koneksi diputus / error upstream | `502` |
| Circuit breaker sedang terbuka | `503` + header `Retry-After` |
| `4xx` dari service (mis. produk tidak ada) | diteruskan apa adanya |

#### `GET /catalog`

```bash
curl http://localhost:8080/catalog
```

```json
200
{
  "message": "Berhasil mengambil katalog",
  "data": [
    {
      "id": 1,
      "name": "Keyboard Mekanik",
      "description": "Keyboard mechanical dengan RGB",
      "price": "750000.00",
      "stock": 10,
      "image": "iVBORw0KGgo...",
      "created_at": "2026-10-30T10:00:00.000Z",
      "rating": { "average_rating": 4.5, "total_reviews": 2 }
    }
  ],
  "meta": { "stale": false, "degraded": [] }
}
```

- Rating diambil paralel (`Promise.all`) dari `GET /reviews/product/{id}`.
- Bila review-service gagal untuk sebuah produk, produk tetap dikirim dengan `"rating": null`
  dan `meta.degraded` berisi `["review-service"]`.
- Bila product-service gagal setelah semua percobaan habis, gateway memakai salinan katalog
  terakhir di memori: `meta.stale` menjadi `true` dan header `X-Cache: stale` dikirim.
  Tanpa salinan, gateway membalas JSON error (`502`/`504`), bukan katalog setengah jadi.
- Panggilan ke service memakai timeout, retry (GET saja), dan circuit breaker; lihat bagian
  [Resilience](#resilience-timeout-retry-circuit-breaker-fallback).

#### Resilience: timeout, retry, circuit breaker, fallback

Empat pola dipasang berlapis di gateway, dari dalam ke luar: **timeout → circuit breaker →
retry → fallback**.

| Lapisan | Berkas | Perilaku |
|---|---|---|
| Timeout | `proxy.js`, `upstream.js` | request yang diteruskan proxy dibatasi `PROXY_TIMEOUT_MS`; panggilan gateway sendiri dibatasi `UPSTREAM_TIMEOUT_MS` per percobaan |
| Circuit breaker | `resilience.js`, `upstream.js` | kegagalan berturut-turut (`BREAKER_THRESHOLD`) membuka breaker selama `BREAKER_RESET_MS`; request ditolak `503` + `Retry-After` tanpa menyentuh service |
| Retry | `resilience.js`, `upstream.js` | hanya GET; koneksi gagal dan status 408/429/502/503/504; full jitter, `Retry-After` dihormati, semua percobaan berbagi `REQUEST_BUDGET_MS` |
| Fallback | `catalog.js` | rating `null` bila review gagal; salinan katalog terakhir (maksimal `STALE_MAX_MS`) bila product gagal |

Status 500 dan seluruh 4xx tidak diulang dan tidak dihitung gagal, karena service-nya masih
bekerja; jawaban 404 diteruskan apa adanya sehingga tidak membuka breaker.

Menguji tanpa merusak service asli:

```bash
cd gateway

# service palsu: product :3000, review :3002
node tools/stubs.js

# proxy pengacau di depan tiap service
node tools/chaos.js --target http://localhost:3000 --port 3100
node tools/chaos.js --target http://localhost:3002 --port 3102

# jalankan gateway menghadap chaos
PRODUCT_URL=http://localhost:3100 REVIEW_URL=http://localhost:3102 npm start

# buat review-service lambat 3 detik
curl -X POST http://localhost:3102/__chaos -H "Content-Type: application/json" \
  -d '{"mode":"slow","delayMs":3000}'

# kembalikan ke normal
curl -X POST http://localhost:3102/__chaos -H "Content-Type: application/json" -d '{"mode":"ok"}'
```

`npm test` menjalankan uji unit pola resilience dan uji skenario memakai gateway sungguhan
sebagai proses anak, lengkap dengan stubs dan chaos.

> Chaos hanya untuk latihan. Jangan dijalankan di server sungguhan.

### 3.2 Ringkasan endpoint order-service

| Method | Endpoint | Fungsi | Sukses | Gagal |
|---|---|---|---|---|
| GET | `/health` | cek service hidup | 200 | — |
| POST | `/orders` | checkout dari isi keranjang | 201 | 422, 409, 503, 500 |
| GET | `/orders/{id}` | detail pesanan + item | 200 | 404, 500 |
| GET | `/orders/user/{userId}` | daftar pesanan user (terbaru di atas) + filter opsional `?status=` | 200 | 422, 500 |
| PATCH | `/orders/{id}/pay` | ubah status `PENDING` → `PAID` | 200 | 404, 409, 500 |

Ketentuan umum:

- Struktur response: `message`, `data`, dan `errors` (khusus 422).
- `unit_price`, `subtotal`, `total_amount` dikirim sebagai **angka**.
- `data.items[]` hanya memuat 5 field: `product_id`, `product_name`, `unit_price`, `quantity`, `subtotal`.
- Id non-angka di path → **404 JSON** (route memakai `->whereNumber()`).
- Detail teknis pada 500/503 hanya muncul bila `APP_DEBUG=true`.

### 3.3 Contoh request & response order-service

#### `GET /health`

```bash
curl http://localhost:3003/health
```

```json
200 { "status": "ok", "service": "order-service" }
```

#### `POST /orders` — sukses

Prasyarat: keranjang user 7 berisi produk 1 (qty 2) dan produk 2 (qty 1).

```bash
curl -X POST http://localhost:3003/orders \
  -H "Content-Type: application/json" \
  -d '{"user_id": 7}'
```

```json
201
{
  "message": "Pesanan berhasil dibuat",
  "data": {
    "id": 1,
    "user_id": 7,
    "status": "PENDING",
    "total_amount": 1850000,
    "items": [
      { "product_id": 1, "product_name": "Keyboard Mekanik", "unit_price": 750000, "quantity": 2, "subtotal": 1500000 },
      { "product_id": 2, "product_name": "Mouse Wireless", "unit_price": 350000, "quantity": 1, "subtotal": 350000 }
    ],
    "created_at": "2026-10-30T10:00:00.000000Z",
    "updated_at": "2026-10-30T10:00:00.000000Z"
  }
}
```

#### Kegagalan `POST /orders` yang diuji

**a. Body tidak valid → 422**

```bash
curl -X POST http://localhost:3003/orders -H "Content-Type: application/json" -d '{}'
```

```json
422
{
  "message": "Data yang dikirim tidak valid",
  "errors": { "user_id": ["Field user_id wajib diisi"] }
}
```

`{"user_id": "abc"}` atau `{"user_id": 0}` juga 422 (`errors.user_id`).

**b. Keranjang kosong → 409**

```bash
curl -X POST http://localhost:3003/orders -H "Content-Type: application/json" -d '{"user_id": 7}'
```

```json
409 { "message": "Keranjang kosong, tidak ada yang bisa di-checkout" }
```

**c. Stok tidak cukup → 409**

Keranjang user 7 berisi produk 4 (`Monitor Gaming 24 Inch`, stok 8) dengan quantity 11.

```json
409 { "message": "Stok Monitor Gaming 24 Inch tidak mencukupi: diminta 11, tersedia 8" }
```

**d. Produk sudah tidak ada → 409**

Produk id 2 dihapus dari product-service, tetapi keranjang user 7 masih memuat id 2.

```json
409 { "message": "Produk Mouse Wireless sudah tidak tersedia" }
```

**e. Service pendukung mati → 503**

```bash
docker compose stop product-services
curl -X POST http://localhost:3003/orders -H "Content-Type: application/json" -d '{"user_id": 7}'
```

```json
503 { "message": "Product service tidak dapat dihubungi, coba lagi nanti" }
```

Sama untuk `docker compose stop cart-service` → 503 dengan pesan cart service.
Detail teknis ditambahkan pada body bila `APP_DEBUG=true`, dan penyebabnya tercatat di
`docker compose logs order-service`.

#### `GET /orders/{id}`

```bash
curl http://localhost:3003/orders/1
```

```json
200
{
  "message": "Berhasil mengambil pesanan",
  "data": {
    "id": 1, "user_id": 7, "status": "PENDING", "total_amount": 1850000,
    "items": [ { "product_id": 1, "product_name": "Keyboard Mekanik", "unit_price": 750000, "quantity": 2, "subtotal": 1500000 } ],
    "created_at": "...", "updated_at": "..."
  }
}
```

- `GET /orders/99` → `404 { "message": "Pesanan dengan id 99 tidak ditemukan" }`
- `GET /orders/abc` → `404 { "message": "Endpoint atau data tidak ditemukan" }` (bukan HTML/500)

#### `GET /orders/user/{userId}`

```bash
curl http://localhost:3003/orders/user/7
```

```json
200
{
  "message": "Berhasil mengambil daftar pesanan",
  "data": [
    { "id": 2, "user_id": 7, "status": "PAID",    "total_amount": 1850000, "items": [ ... ], "created_at": "...", "updated_at": "..." },
    { "id": 1, "user_id": 7, "status": "PENDING", "total_amount": 150000,  "items": [ ... ], "created_at": "...", "updated_at": "..." }
  ]
}
```

- Urutan **terbaru di atas** (`created_at desc`, lalu `id desc`).
- User tanpa pesanan → `200 { "message": "...", "data": [] }` (bukan 404).
- Filter status:

```bash
curl "http://localhost:3003/orders/user/7?status=PENDING"
curl "http://localhost:3003/orders/user/7?status=PAID"
curl "http://localhost:3003/orders/user/7?status=SHIPPED"
```

```json
422
{
  "message": "Data yang dikirim tidak valid",
  "errors": { "status": ["Status harus PENDING atau PAID"] }
}
```

#### `PATCH /orders/{id}/pay`

```bash
curl -X PATCH http://localhost:3003/orders/1/pay
```

```json
200
{
  "message": "Pesanan berhasil dibayar",
  "data": { "id": 1, "user_id": 7, "status": "PAID", "total_amount": 150000, "items": [ ... ], "created_at": "...", "updated_at": "..." }
}
```

- Membayar pesanan yang sudah `PAID` → `409 { "message": "Pesanan berstatus PAID, hanya pesanan PENDING yang dapat dibayar" }`
- Id tidak ada → `404 { "message": "Pesanan dengan id 99 tidak ditemukan" }`
- Id non-angka → `404 { "message": "Endpoint atau data tidak ditemukan" }`

### 3.4 Endpoint service lain yang dipakai order-service

Hanya dibaca, tidak diubah:

| Service | Endpoint | Dipakai untuk |
|---|---|---|
| product-service | `GET /products/{id}` | nama, harga (`"750000.00"` → float), stok |
| cart-service | `GET /carts/{userId}` | daftar `items[].product_id` + `items[].quantity` |
| cart-service | `DELETE /carts/{userId}` | mengosongkan keranjang setelah checkout (best effort) |

Ringkas endpoint lain milik service tersebut (tidak dipakai order-service):
product-service `GET/POST/PUT/DELETE /products`, cart-service `POST /carts`,
`PUT /carts/items/{id}`, `DELETE /carts/items/{id}`.

---

## 4. Environment Variable

### 4.1 order-service (`order-service/.env.example`)

| Variabel | Contoh | Keterangan |
|---|---|---|
| `APP_NAME` | `order-service` | |
| `APP_ENV` | `local` | |
| `APP_KEY` | *(kosong di example)* | diisi kunci demo lewat compose |
| `APP_DEBUG` | `true` | `false` saat produksi → detail teknis disembunyikan |
| `APP_URL` | `http://localhost:3003` | |
| `LOG_CHANNEL` | `stack` (`stderr` di compose) | |
| `LOG_LEVEL` | `debug` | |
| `DB_CONNECTION` | `mysql` | wajib MySQL |
| `DB_HOST` | `127.0.0.1` (`order-db` di compose) | |
| `DB_PORT` | `3306` | port host dipetakan ke **3307** |
| `DB_DATABASE` | `orderdb` | |
| `DB_USERNAME` | `appuser` | |
| `DB_PASSWORD` | `apppassword` | kredensial demo, bukan rahasia produksi |
| `PRODUCT_SERVICE_BASE_URL` | `http://localhost:3000` (`http://product-services:3000` di compose) | |
| `PRODUCT_SERVICE_TIMEOUT` | `5` | detik, di-clamp maksimal 5 |
| `CART_SERVICE_BASE_URL` | `http://localhost:3001` (`http://cart-service:3001` di compose) | |
| `CART_SERVICE_TIMEOUT` | `5` | detik, di-clamp maksimal 5 |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173,...` | origin frontend yang diizinkan (dipisahkan koma) |

### 4.2 gateway (`gateway/config.js`)

| Variabel | Default | Keterangan |
|---|---|---|
| `PORT` | `8080` | port listen gateway |
| `NODE_ENV` | `development` | `production` menonaktifkan izin origin localhost sembarang port |
| `PRODUCT_URL` | `http://localhost:3000` | base URL product-service (`http://product-services:3000` di compose) |
| `CART_URL` | `http://localhost:3001` | base URL cart-service (`http://cart-service:3001` di compose) |
| `REVIEW_URL` | `http://localhost:3002` | base URL review-service (`http://review-service:3002` di compose) |
| `ORDER_URL` | `http://localhost:3003` | base URL order-service (`http://order-service:3003` di compose) |
| `CORS_ORIGIN` | 4 origin Vite default | origin yang diizinkan, dipisahkan koma; `*` hanya untuk tanpa credentials |
| `PROXY_TIMEOUT_MS` | `3000` | batas diam saat request diteruskan proxy |
| `UPSTREAM_TIMEOUT_MS` | `800` | batas satu percobaan panggilan gateway ke service |
| `UPSTREAM_RETRIES` | `2` | jumlah pengulangan, di luar percobaan pertama |
| `RETRY_BASE_MS` | `100` | dasar jeda backoff |
| `RETRY_CAP_MS` | `1000` | batas atas jeda backoff |
| `REQUEST_BUDGET_MS` | `2500` | batas total semua percobaan satu request |
| `BREAKER_THRESHOLD` | `5` | jumlah gagal berturut-turut sebelum breaker terbuka |
| `BREAKER_RESET_MS` | `10000` | lama breaker terbuka sebelum mencoba lagi |
| `STALE_MAX_MS` | `600000` | umur maksimum data cadangan katalog |
| `JWT_SECRET` | *(wajib)* | kunci HS256 untuk menandatangani token; gateway berhenti bila kosong |
| `JWT_EXPIRES_IN` | `15m` | masa berlaku token (mis. `15m`, `8s`, atau detik) |
| `LOGIN_LIMIT` | `10` | jumlah maksimum percobaan login per IP per menit |

### 4.3 Variabel penting di `docker-compose.yml`

| Service | Variabel kunci |
|---|---|
| `gateway` | `PORT=8080`, `NODE_ENV=production`, `PRODUCT_URL=http://product-services:3000`, `CART_URL=http://cart-service:3001`, `REVIEW_URL=http://review-service:3002`, `ORDER_URL=http://order-service:3003`, `CORS_ORIGIN=<origin frontend>`, `PROXY_TIMEOUT_MS=3000`, `REQUEST_BUDGET_MS=2500`, `JWT_SECRET=${JWT_SECRET}` |
| `order-service` | `APP_ENV=local`, `APP_DEBUG=true`, `APP_KEY=<demo base64>`, `LOG_CHANNEL=stderr`, `LOG_LEVEL=debug`, `DB_HOST=order-db`, `DB_DATABASE=orderdb`, `PRODUCT_SERVICE_BASE_URL=http://product-services:3000`, `CART_SERVICE_BASE_URL=http://cart-service:3001`, `CORS_ALLOWED_ORIGINS=<origin frontend>` |
| `cart-service` | `APP_KEY=<demo base64>`, `APP_ENV=local`, `APP_DEBUG=true`, `LOG_CHANNEL=stderr`, `DB_HOST=cart-db` (pgsql), `PRODUCT_SERVICE_BASE_URL=http://product-services:3000`, `CORS_ALLOWED_ORIGINS=<origin frontend>` |
| `review-service` | `HOST=0.0.0.0`, `PORT=3002`, `MONGO_URI=mongodb://appuser:apppassword@review-db:27017/?authSource=admin`, `PRODUCT_SERVICE_URL=http://product-services:3000`, `CORS_ALLOWED_ORIGINS=<origin frontend>` |
| `product-services` | `DB_HOST=product-db`, `DB_NAME=productdb`, `DB_USER=appuser`, `DB_PASSWORD=apppassword`; `PORT` sengaja **tidak** di-set (default `3000` di `server.js`, karena `wait-for-it` menimpa variabel `PORT` dari argumen `product-db:3306`) |
| Database | `MYSQL_ROOT_PASSWORD`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `POSTGRES_*`, `MONGO_INITDB_ROOT_*` (kredensial demo) |

---

## 5. Keputusan Desain & Keterbatasan

### 5.1 Keputusan desain

1. **Snapshot** nama & harga produk disimpan di `order_items`. Perubahan harga produk tidak
   memengaruhi pesanan lama.
2. **Transaksi database**: `DB::transaction` menyimpan `orders` + `order_items` sekaligus;
   bila satu gagal, semuanya di-rollback.
3. **Cart clear best effort**: pesanan yang sudah tersimpan tidak dibatalkan bila pengosongan
   keranjang gagal; kegagalan dicatat sebagai `Log::warning` dan response tetap `201`.
4. **Stok hanya diperiksa, tidak dikurangi** (di luar lingkup UTS).
5. **Timeout + retry terbatas** pada panggilan antar service: cart-service dan review-service
   memakai timeout 1 detik dan satu kali retry untuk GET. order-service tetap timeout 5 detik
   **tanpa retry** karena retry berisiko menggandakan checkout.
6. **Pemetaan error eksplisit** lewat exception khusus: 404/409/503/500 terpisah; detail
   teknis hanya saat `APP_DEBUG=true`.
7. **Client HTTP di `app/Clients/`** agar lapisan "client" terpisah dari service.
8. **Eager loading `with('items')`** pada `find`, `listForUser`, dan `pay` untuk menghindari N+1.
9. **Angka pada response**: `unit_price`/`subtotal`/`total_amount` diserialisasi sebagai angka
   walau tersimpan sebagai `decimal`.
10. **Tanpa automated test** (keputusan pengerjaan); verifikasi lewat checklist manual dan demo.

Keputusan khusus API Gateway:

11. **Proxy di root dengan `pathFilter`**, bukan `app.use('/products', proxy)`, agar prefix
    endpoint tidak terpotong dan kontrak API lama tetap sama.
12. **`express.json()` tidak dipasang global di depan proxy** supaya body request besar
    (termasuk Base64 gambar produk) tidak dibaca ulang gateway. Body hanya dibaca oleh
    `policy.js` untuk rute yang memeriksa `user_id` di body (batas 100 KB), lalu dikirim ulang
    lewat `fixRequestBody`.
13. **CORS terpusat** di gateway dan dipasang sebelum proxy; service lama tetap punya CORS
    sendiri untuk akses langsung saat debugging.
14. **`GET /catalog` memakai `Promise.all`** untuk review per produk; kegagalan review
    diisolasi per produk (`rating: null`), sedangkan kegagalan product-service membalas error.
15. **Hanya gateway yang membuka port ke host.** Akses langsung ke service dan database ditutup
    di Docker Compose; header identitas `X-User-Id`/`X-User-Role` hanya diisi gateway setelah
    token diverifikasi.
16. **Resilience berlapis di gateway** (`config.js`, `resilience.js`, `upstream.js`, `proxy.js`,
    `catalog.js`): timeout → circuit breaker → retry → fallback. Retry hanya untuk GET dan
    status sementara; semua percobaan berbagi satu `REQUEST_BUDGET_MS`.

### 5.2 Keterbatasan yang disadari

- **Tanpa idempotency key** pada `POST /orders`: request ganda dapat membuat dua pesanan.
- **Tidak ada pengurangan stok** → kemungkinan oversell pada request bersamaan.
- **Tanpa outbox/message broker**: pengosongan keranjang yang gagal tidak diulang otomatis;
  keranjang bisa berisi ulang.
- **order-service tanpa retry** antar service: gangguan sesaat pada panggilan product/cart
  langsung menjadi `503`; service lain sudah memakai retry GET terbatas.
- **Kepemilikan objek di dalam service belum diperiksa.** Gateway hanya bisa memeriksa
  `user_id` di URL/body. Untuk `PUT/DELETE /carts/items/:id` dan `/orders/:id`, service masih
  perlu mencocokkan `X-User-Id` dengan pemilik baris (risiko OWASP API1/BOLA).
- **Tanpa pagination** pada daftar pesanan user.
- **Tanpa automated test**; regresi dijaga manual.
- **Gateway memakai rate limit in-memory** (per IP, per instance); beberapa instance gateway
  menghitung sendiri-sendiri.
- **`GET /catalog` melakukan N+1 request internal** (satu review request per produk). Untuk
  jumlah produk besar perlu endpoint batch di review-service.
- **Cache gateway hanya untuk fallback**: salinan katalog terakhir disimpan di memori, bukan
  cache respons penuh. Setiap request tetap memanggil service selama service sehat.
- **Retry gateway hanya untuk GET**; request yang mengubah data tidak pernah diulang otomatis.

### 5.3 Deviasi sadar dari contoh soal

- **Data demo memakai `database/init.sql` apa adanya.** Empat produk pertama yang dipakai
  dalam skenario pengujian:

  | id | nama | harga | stok |
  |---|---|---|---|
  | 1 | Keyboard Mekanik | 750000.00 | 10 |
  | 2 | Mouse Wireless | 350000.00 | 10 |
  | 3 | Headset Gaming | 800000.00 | 15 |
  | 4 | Monitor Gaming 24 Inch | 2100000.00 | 8 |

  File juga memuat produk demo tambahan (id 5–10). Kasus "stok kurang" didemokan dengan
  **id 4, quantity 11** (stok 8).
- **Format timestamp** mengikuti default Laravel (ISO-8601 UTC, mis.
  `2026-10-30T10:00:00.000000Z`); nilai pada soal hanya ilustrasi.
- **Folder `car-service` di-rename menjadi `cart-service`** agar sesuai struktur repo pada soal;
  isi dan kontraknya tidak diubah.
- **Tanpa awalan `/api`** pada route order-service (`apiPrefix: ''`), konsisten dengan
  cart-service dan contoh soal.

---

## 6. Struktur Repo

```
mi-pdsku/
├── docker-compose.yml          # orkestrasi gateway + 4 service + 4 database
├── README.md                   # dokumentasi proyek
├── docs/
│   └── API_GATEWAY_AUDIT.md    # audit service, endpoint, dan rencana integrasi gateway
├── insomnia/
│   ├── mi-pdsku-jwt.json       # koleksi siap impor untuk pengujian JWT
│   └── README.md               # langkah import dan urutan pengujian
├── gateway/                    # API Gateway Express     — :8080
│   ├── index.js                # proxy, CORS, /health, /catalog, logging
│   ├── auth.js                 # login, verifikasi JWT, rate limit
│   ├── policy.js               # aturan akses per role dan kepemilikan
│   ├── users.js                # akun demo (hash bcrypt)
│   ├── package.json, package-lock.json
│   ├── Dockerfile, .dockerignore
├── database/
│   ├── init.sql                # skema + data awal product-db
│   └── product-images.sql      # UPDATE gambar produk (dijalankan setelah init.sql)
├── product-images/             # arsip gambar produk terormalisasi (800×800 JPEG)
│   ├── processed/              # gambar yang dikonversi ke Base64 oleh product-images.sql
│   └── README.md               # pipeline processed → SQL → DB
├── ecommerce-ui/               # frontend React + Vite (opsional) — :5173
│   ├── .env.example            # VITE_API_URL (base URL gateway)
│   ├── src/
│   │   ├── auth/               # AuthProvider, token store, context
│   │   ├── components/         # auth, cart, common, layout, product, review
│   │   ├── context/            # CartContext
│   │   ├── pages/              # Home, ProductDetail, Cart, Orders, OrderDetail, Login
│   │   ├── services/           # base URL gateway + endpoint product/cart/review/order/auth
│   │   └── styles/             # token, global, layout, beranda, katalog, keranjang, pesanan, ulasan, auth
│   └── README.md
├── product-service/            # Node.js/Express  — :3000
│   ├── Dockerfile, .dockerignore
│   ├── app.js, server.js
│   ├── routes/, controllers/, models/, config/
├── cart-service/               # Laravel           — :3001
│   ├── Dockerfile
│   ├── app/, routes/, database/
├── review-service/             # Flask             — :3002
│   ├── Dockerfile, requirements.txt
│   ├── run.py, app/
├── order-service/              # Laravel           — :3003  (fokus UTS)
│   ├── Dockerfile, .dockerignore
│   ├── app/
│   │   ├── Clients/            # ProductServiceClient, CartServiceClient
│   │   ├── Exceptions/         # exception bisnis & kegagalan service
│   │   ├── Http/Controllers/   # OrderController
│   │   ├── Http/Requests/      # ApiFormRequest, StoreOrderRequest, ListOrdersRequest
│   │   ├── Models/             # Order, OrderItem
│   │   └── Services/           # OrderService
│   ├── routes/api.php
│   ├── database/migrations/
│   └── bootstrap/app.php       # apiPrefix '', handler 404 JSON
```

---

## 7. Pengujian API Gateway

### 7.1 Validasi & menjalankan

```bash
docker compose config
docker compose up --build -d
docker compose ps
docker compose logs gateway
```

### 7.2 Health, proxy, dan agregasi

| Uji | Perintah | Harapan |
|---|---|---|
| Health gateway | `curl http://localhost:8080/health` | `200 {"status":"OK","service":"API Gateway"}` |
| Dependency | `curl http://localhost:8080/health/dependencies` | `200` bila semua service hidup |
| Product | `curl http://localhost:8080/products` | daftar produk, `price` string |
| Product detail | `curl http://localhost:8080/products/1` | produk id 1 |
| Cart | `curl http://localhost:8080/carts/1` | keranjang user 1 |
| Review | `curl http://localhost:8080/reviews/product/1` | `summary` + `reviews` |
| Order | `curl http://localhost:8080/orders/user/1` | daftar pesanan user 1 |
| Katalog | `curl http://localhost:8080/catalog` | produk + `rating` |
| 404 | `curl -i http://localhost:8080/tidak-ada` | `404` JSON |

Tulis (POST/PUT/PATCH/DELETE) diuji dengan payload yang sama seperti memanggil service
langsung, mis. `POST /carts`, `PUT /carts/items/{id}`, `POST /reviews`, `POST /orders`, dan
`PATCH /orders/{id}/pay`.

### 7.3 Skenario kegagalan

```bash
# Review mati: katalog tetap 200, rating menjadi null, meta.degraded terisi
docker compose stop review-service
curl http://localhost:8080/catalog
docker compose start review-service

# Product mati: katalog memakai salinan terakhir (200, meta.stale) bila sudah pernah
# berhasil; tanpa salinan gateway membalas 502. Endpoint /products juga 502.
docker compose stop product-services
curl -i http://localhost:8080/catalog
docker compose start product-services
```

Kegagalan berulang membuka circuit breaker: request berikutnya dijawab `503` +
`Retry-After` tanpa menyentuh service. Keadaan breaker dapat dilihat admin di
`GET /health/circuits`.

### 7.4 CORS preflight

```bash
curl -i -X OPTIONS http://localhost:8080/orders \
  -H "Origin: http://localhost:5173" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: content-type,authorization"
```

Harapan: `204`, `Access-Control-Allow-Origin` berisi origin tersebut,
`Access-Control-Allow-Methods` memuat `GET, POST, PUT, PATCH, DELETE, OPTIONS`, dan
`Access-Control-Allow-Headers` memuat `Content-Type` serta `Authorization`.

### 7.5 Regression

```bash
curl http://localhost:3000/healt
curl http://localhost:3001/carts/1
curl http://localhost:3002/health
curl http://localhost:3003/health
```

Keempat service lama harus tetap membalas seperti sebelum gateway ditambahkan, dan data pada
volume database tidak berubah. Frontend diuji dengan `npm run dev` lalu memastikan beranda
memuat katalog + rating, detail produk, keranjang, checkout, dan pembayaran pesanan.

### 7.6 Catatan verifikasi

Pengujian awal proxy/agregasi memakai upstream tiruan untuk memastikan setiap skenario
kegagalan. Setelah itu seluruh stack dijalankan dengan `docker compose up --build -d`
(9 container: gateway + 4 service + 4 database) dan regression penuh lolos:

- `GET /health` dan `GET /health/dependencies` → `200`, keempat dependency `up`.
- `GET /catalog` → `200` dengan 10 produk nyata; saat `review-service` dihentikan katalog
  tetap `200` dan `rating` menjadi `null`, lalu pulih setelah service dinyalakan lagi.
- `GET /products`, `/products/1`, `/carts/1`, `/reviews/product/1`, `/orders/user/1` → `200`.
- Alur tulis lewat gateway: `POST /carts` (`201`), `PUT /carts/items/{id}` (`200`),
  `POST /reviews` (`201`), `POST /orders` (`201`, `PENDING`),
  `PATCH /orders/{id}/pay` (`200`, `PAID`), `DELETE /reviews/{id}` (`200`), dan
  `DELETE /carts/{id}` (`200`). Keranjang otomatis kosong setelah checkout.
- Saat `product-services` dihentikan: `/catalog` memakai salinan terakhir (`200`, `meta.stale`)
  bila sudah pernah berhasil, atau `502` JSON bila belum ada salinan; `/products` membalas
  `502`, sementara `/carts/1` tetap `200` karena cart-service tidak memanggil product saat baca.
- Preflight CORS origin `http://localhost:5173` → `204` + header; origin asing → `204`
  tanpa header CORS dan tidak diteruskan ke service.
- Regression langsung ke port lama `3000`–`3003` → semuanya `200`; port tetap terbuka.

Uji otomatis resilience ada di `gateway/test/`. `npm test` di folder `gateway` menjalankan
35 uji (21 unit pola + 14 skenario gateway sungguhan dengan stubs dan chaos) dan seluruhnya
lolos. Smoke test manual juga dijalankan terhadap `npm start` dengan stubs: `/health` `200`,
`/catalog` `200` dengan 3 produk dan rating, `/health/dependencies` `503` saat cart/order
mati, serta `/health/circuits` `200` setelah login admin.

> Catatan: request tulis harus menyertakan `Content-Type: application/json` **dan** body JSON
> valid. Laravel membalas redirect `302` bila validasi gagal pada request yang tidak meminta
> JSON (`Accept` tanpa `application/json`); ini perilaku cart-service/order-service yang sudah
> ada, bukan perubahan dari gateway.
