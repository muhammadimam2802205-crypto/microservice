# Audit Project — Implementasi API Gateway

Dokumen ini adalah hasil audit repository `D:\mi-pdsku` sebelum API Gateway ditambahkan.
Seluruh nama service, port, endpoint, dan environment variable di bawah ini dibaca langsung
dari source code dan `docker-compose.yml`, bukan diasumsikan dari nama folder.

## 1. Arsitektur Sebelum Gateway

```
Browser / curl
   │
   ├── :3000 ──▶ product-services (Node/Express) ──▶ product-db  (MySQL 8)
   ├── :3001 ──▶ cart-service     (Laravel)       ──▶ cart-db     (PostgreSQL 16)
   ├── :3002 ──▶ review-service   (Flask)         ──▶ review-db   (MongoDB 7)
   └── :3003 ──▶ order-service    (Laravel)       ──▶ order-db    (MySQL 8)

Komunikasi internal:
   cart-service   ──GET /products/{id}──▶ product-services
   review-service ──GET /products/{id}──▶ product-services
   order-service  ──GET /products/{id}──▶ product-services
   order-service  ──GET/DELETE /carts/{userId}──▶ cart-service
```

Frontend `ecommerce-ui` (React + Vite, port 5173) memanggil **keempat service langsung**
memakai empat base URL berbeda (`VITE_PRODUCT_API_URL`, `VITE_CART_API_URL`,
`VITE_REVIEW_API_URL`, `VITE_ORDER_API_URL`). Setiap service mengatur CORS sendiri.

## 2. Daftar Service

| Service | Container / Compose name | Teknologi | Port host → container | Database |
|---|---|---|---|---|
| Product Service | `product-services` | Node.js 22 / Express 5 | `3000:3000` | `product-db` — MySQL 8 (`3306`) |
| Cart Service | `cart-service` | Laravel / PHP 8.4 | `3001:3001` | `cart-db` — PostgreSQL 16 (`5432`) |
| Review Service | `review-service` | Python 3.12 / Flask | `3002:3002` | `review-db` — MongoDB 7 (`27017`) |
| Order Service | `order-service` | Laravel / PHP 8.4 | `3003:3003` | `order-db` — MySQL 8 (host `3307`) |
| Frontend | tidak dijalankan compose | React 19 / Vite 8 | `5173` (dev) | — |

Catatan penting:

- Nama compose Product Service adalah **`product-services`** (pakai `s`), bukan
  `product-service`.
- `cart-service` dan `order-service` memakai `apiPrefix: ''`, sehingga endpoint-nya
  **tanpa** awalan `/api`.
- `product-service` mengekspos health check dengan ejaan **`/healt`** (tanpa `h`).
- `cart-service` tidak punya endpoint health khusus; probe dependency memakai `GET /carts/1`.
- `review-service` dan `order-service` memakai `GET /health`.

## 3. Daftar Endpoint Aktual

### 3.1 Product Service — `product-services:3000`

| Method | Path | Keterangan |
|---|---|---|
| GET | `/healt` | health check (ejaan asli service) |
| GET | `/products` | daftar produk |
| GET | `/products/{id}` | detail produk |
| POST | `/products` | tambah produk (body menyertakan `image` Base64) |
| PUT | `/products/{id}` | ubah produk |
| DELETE | `/products/{id}` | hapus produk |

Bentuk respons: `{ "message": "...", "data": ... }`. `price` dari MySQL `DECIMAL`
dikembalikan sebagai string, mis. `"750000.00"`.

### 3.2 Cart Service — `cart-service:3001`

| Method | Path | Keterangan |
|---|---|---|
| GET | `/carts/{userId}` | keranjang user + `items[]` + `total_quantity` |
| POST | `/carts` | tambah item (`user_id`, `product_id`, `quantity`) |
| PUT | `/carts/items/{id}` | ubah quantity item |
| DELETE | `/carts/items/{id}` | hapus satu item |
| DELETE | `/carts/{userId}` | kosongkan keranjang |

Bentuk respons: `{ "message": "...", "data": ... }`. `DELETE /carts/{userId}` membalas
`deleted_items`.

### 3.3 Review Service — `review-service:3002`

| Method | Path | Keterangan |
|---|---|---|
| GET | `/health` | health check |
| GET | `/reviews/product/{productId}` | daftar review + `summary` |
| GET | `/reviews/{reviewId}` | detail review |
| POST | `/reviews` | buat review |
| PUT | `/reviews/{reviewId}` | ubah review |
| DELETE | `/reviews/{reviewId}` | hapus review |

`GET /reviews/product/{id}` membalas:

```json
{
  "message": "Berhasil mengambil review produk",
  "data": {
    "product_id": 1,
    "summary": { "average_rating": 4.5, "total_reviews": 2 },
    "reviews": []
  }
}
```

### 3.4 Order Service — `order-service:3003`

| Method | Path | Keterangan |
|---|---|---|
| GET | `/health` | health check |
| POST | `/orders` | checkout keranjang |
| GET | `/orders/{id}` | detail pesanan |
| GET | `/orders/user/{userId}?status=` | daftar pesanan user |
| PATCH | `/orders/{id}/pay` | bayar pesanan `PENDING` |

Bentuk respons: `{ "message": "...", "data": ... }`; error validasi menambahkan `errors`.

## 4. Environment Variable yang Sudah Ada

| Service | Variabel kunci |
|---|---|
| `product-services` | `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` (PORT tidak di-set di compose) |
| `cart-service` | `APP_KEY`, `APP_ENV`, `DB_*` (pgsql), `PRODUCT_SERVICE_BASE_URL`, `CORS_ALLOWED_ORIGINS` |
| `review-service` | `HOST`, `PORT`, `MONGO_URI`, `MONGO_DB_NAME`, `PRODUCT_SERVICE_URL`, `CORS_ALLOWED_ORIGINS` |
| `order-service` | `APP_KEY`, `DB_*`, `PRODUCT_SERVICE_BASE_URL`, `PRODUCT_SERVICE_TIMEOUT`, `CART_SERVICE_BASE_URL`, `CART_SERVICE_TIMEOUT`, `CORS_ALLOWED_ORIGINS` |

URL antar-container memakai nama service compose, mis.
`http://product-services:3000` dan `http://cart-service:3001` — **bukan** `localhost`.

## 5. Alur Komunikasi

1. **Katalog**: frontend memanggil `GET /products` ke product-service, lalu memanggil
   `GET /reviews/product/{id}` satu kali per produk ke review-service (N+1 request dari
   browser).
2. **Detail produk**: `GET /products/{id}` + `GET /reviews/product/{id}`.
3. **Keranjang**: cart-service memvalidasi produk lewat `GET /products/{id}`.
4. **Checkout**: order-service mengambil `GET /carts/{userId}`, memvalidasi setiap produk
   lewat `GET /products/{id}`, menyimpan pesanan, lalu `DELETE /carts/{userId}`.
5. **Review baru**: review-service memvalidasi produk lewat `GET /products/{id}`.

## 6. Rencana Integrasi Gateway

### 6.1 Pemetaan path

Gateway berjalan di port **8080** dan memakai prefix logis yang sama dengan path asli,
sehingga kontrak API tidak berubah:

| Prefix gateway | Target internal | Contoh |
|---|---|---|
| `/products` | `http://product-services:3000` | `GET /products/1` |
| `/carts` | `http://cart-service:3001` | `GET /carts/1` |
| `/reviews` | `http://review-service:3002` | `GET /reviews/product/1` |
| `/orders` | `http://order-service:3003` | `POST /orders` |
| `/catalog` | agregasi product + review | `GET /catalog` |
| `/health/circuits` | gateway (khusus admin) | keadaan circuit breaker |

Karena prefix tidak boleh terpotong, proxy dipasang di root dengan `pathFilter`
(`/products`, `/products/*`, dst.), bukan di-mount pada `app.use('/products', ...)`.

### 6.2 Keputusan teknis

- **Express 5 + `http-proxy-middleware` v3**, ES Modules.
- **Tanpa `express.json()`** di depan proxy agar body request tidak dibaca/diubah gateway.
- **CORS terpusat** di gateway, dipasang sebelum proxy, dengan origin dari `CORS_ORIGIN`.
- **`GET /catalog`** mengambil produk lebih dulu, lalu review setiap produk secara paralel
  dengan `Promise.all`. Kegagalan review per produk tidak menggagalkan katalog
  (`rating: null`); kegagalan product-service membalas error JSON.
- **Resilience berlapis** di `config.js`, `resilience.js`, `upstream.js`, `proxy.js`, dan
  `catalog.js`, dari dalam ke luar: timeout → circuit breaker → retry → fallback.
  Pemetaan status: kegagalan jaringan `502`, timeout `504`, breaker terbuka `503` +
  `Retry-After`. Hanya GET yang diulang, dan hanya untuk kegagalan sementara
  (koneksi gagal, 408/429/502/503/504).
- **`GET /health`** gateway tidak bergantung pada service lain. Pemeriksaan dependency
  tersedia terpisah di `GET /health/dependencies`; keadaan breaker di `GET /health/circuits`
  (khusus admin).
- **Logging** hanya mencatat method, path tanpa query string, status, dan durasi — tidak
  mencatat body, token, atau password.

### 6.3 Kompatibilitas yang dijaga

- Method, body, query, header, status, dan JSON response diteruskan apa adanya.
- Port lama (`3000`–`3003`) **tetap dibuka** agar demo/curl langsung dan proses rollback
  masih bisa dilakukan. Gateway adalah pintu masuk utama, bukan satu-satunya jalan.
- Frontend hanya diubah pada lapisan `src/services/api.js` dan `HomePage` (memakai
  `/catalog`); tampilan, routing, state, dan payload tidak berubah.
- Database, volume, dan konfigurasi service lama tidak diubah.

### 6.4 Risiko & mitigasi

| Risiko | Mitigasi |
|---|---|
| Nama service salah (`product-service` vs `product-services`) | memakai nama aktual dari compose |
| Body JSON rusak karena parser di gateway | tidak memasang `express.json()` |
| Prefix path terpotong | `pathFilter` + proxy di root |
| Review-service mati membuat katalog gagal | rating per produk di-`try/catch`, hasil `null` |
| Service lambat menggantung request | timeout berlapis: `PROXY_TIMEOUT_MS` di proxy, `UPSTREAM_TIMEOUT_MS` per percobaan dengan `REQUEST_BUDGET_MS` |
| Service mati berulang membebani upstream | circuit breaker (`BREAKER_THRESHOLD`, `BREAKER_RESET_MS`) menolak cepat dengan `503` + `Retry-After` |
| Kegagalan sementara terlihat pengguna | retry GET dengan full jitter; `Retry-After` dihormati |
| Product-service mati saat katalog dibuka | data cadangan terakhir (`STALE_MAX_MS`), ditandai `meta.stale` dan `X-Cache: stale` |
| Preflight CORS gagal | middleware `cors` dipasang sebelum proxy, method `OPTIONS` diizinkan |
| Port 8080 bentrok | pesan error `EADDRINUSE` yang jelas saat startup |

## 7. Hasil Verifikasi Implementasi

Verifikasi dilakukan pada 29 November 2026.

| Uji | Hasil |
|---|---|
| `docker compose config --quiet` | valid |
| Build image `gateway` | berhasil (`node:22-alpine`, `npm ci --omit=dev`) |
| `node --check gateway/index.js` | lolos |
| `npm run build` di `ecommerce-ui` | berhasil (59 modul) |
| `GET /health` | `200 {"status":"OK","service":"API Gateway"}` |
| `GET /health/dependencies` | `200`, keempat dependency `up` |
| `GET /catalog` | `200`, produk + `rating`; review yang gagal menghasilkan `rating: null` |
| Proxy `GET/POST/PUT/PATCH/DELETE` | method, path, `Content-Type`, `Authorization`, dan body utuh |
| Prefix path | tidak terpotong (`/carts/items/5` tetap `/carts/items/5`) |
| Endpoint tidak dikenal | `404` JSON |
| Upstream mati (`ECONNREFUSED`) | `502` JSON (kegagalan jaringan) |
| Upstream menggantung | `504` JSON setelah `PROXY_TIMEOUT_MS` (proxy) atau `UPSTREAM_TIMEOUT_MS` (agregasi) |
| Circuit breaker terbuka | `503` JSON + `Retry-After`, service tidak disentuh |
| `/catalog` saat product mati dengan cadangan | `200`, `meta.stale: true`, `X-Cache: stale` |
| Preflight origin diizinkan | `204` + header CORS |
| Preflight origin ditolak | `204` tanpa `Access-Control-Allow-Origin` |

Pengujian proxy dan agregasi diawali dengan upstream tiruan (mock) agar hasil setiap skenario
kegagalan dapat dipastikan. Setelah Docker pulih, seluruh stack dijalankan dengan
`docker compose up --build -d` (9 container) dan regression penuh juga lolos:

| Uji full-stack (container nyata) | Hasil |
|---|---|
| 9 container berjalan, `api-gateway` `healthy` | ya |
| `GET /health`, `GET /health/dependencies` | `200`, keempat dependency `up` |
| `GET /catalog` (10 produk nyata) | `200`, `rating` terisi |
| `review-service` dihentikan → `GET /catalog` | `200`, `rating: null`; pulih setelah start |
| `product-services` dihentikan → `/catalog`, `/products` | `502` JSON (atau `200` stale bila cadangan tersedia); `/carts/1` tetap `200` |
| `POST /carts` → `PUT /carts/items/{id}` | `201` → `200` |
| `POST /reviews` → `DELETE /reviews/{id}` | `201` → `200` |
| `POST /orders` → `PATCH /orders/{id}/pay` | `201 PENDING` → `200 PAID`, keranjang kosong |
| Preflight CORS (diizinkan / asing) | `204` + header / `204` tanpa header |
| Regression langsung port `3000`–`3003` | semua `200` |
