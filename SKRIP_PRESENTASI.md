# SKRIP_PRESENTASI.md — Skrip Siap Baca

Dokumen ini berisi **skrip kata demi kata** untuk presentasi, lengkap dengan penjelasan kode,
folder, langkah demo, dan perintah menjalankan project.

> Cara pakai: baca bagian **A** untuk presentasi utama. Kalau waktu hanya 5 menit, pakai
> bagian **C**. Bagian **D** dipakai kalau penguji minta penjelasan kode.

---

# A. Skrip presentasi 12 menit

## 0:00–0:45 — Pembukaan

*(berdiri di depan, buka slide judul)*

> "Selamat pagi, Bapak/Ibu dan teman-teman. Nama saya **Muhammad Imam Al Ma'ruf**, NIM
> **2401161010**. Pada kesempatan ini saya akan mempresentasikan proyek e-commerce berbasis
> **microservices** yang saya buat, dengan fokus pada **order-service**.
>
> Yang akan saya tunjukkan ada tiga: bagaimana arsitekturnya, bagaimana alur checkout bekerja,
> dan bagaimana hasilnya bisa didemokan langsung dari frontend."

---

## 0:45–1:45 — Latar belakang dan tujuan

*(slide: Latar Belakang)*

> "Proyek ini terdiri dari empat service: **product-service**, **cart-service**,
> **review-service**, dan **order-service**. Masing-masing service punya tanggung jawab sendiri
> dan database sendiri.
>
> Tujuan saya bukan membuat e-commerce lengkap, tetapi menunjukkan bagaimana beberapa service
> yang terpisah bisa bekerja sama menyelesaikan satu transaksi.
>
> Saya memilih **order-service** karena di sinilah integrasi paling kompleks terjadi. Saat
> checkout, order-service harus mengambil data keranjang, memvalidasi produk dan stok,
> menghitung total, menyimpan pesanan, lalu mengosongkan keranjang."

---

## 1:45–3:15 — Arsitektur

*(slide: Arsitektur, tunjuk diagram)*

> "Ini gambaran arsitekturnya. Ada empat service dan empat database.
>
> **product-service** berjalan di port 3000 memakai Node.js dan Express, dengan database MySQL.
> **cart-service** di port 3001 memakai Laravel dan PostgreSQL. **review-service** di port 3002
> memakai Flask dan MongoDB. Dan **order-service** di port 3003 memakai Laravel dan MySQL.
>
> Tidak ada API Gateway. Frontend React memanggil tiap service secara langsung lewat HTTP.
>
> Yang penting di sini: **order-service tidak membuka database cart atau product**. Saat
> checkout, ia memanggil API cart-service dan product-service. Jadi batas antar service tetap
> terjaga."

*(tunjuk panah pada diagram)*

> "Ada dua panggilan utama dari order-service: `GET /carts/{userId}` untuk mengambil keranjang,
> dan `GET /products/{id}` untuk mengambil data produk. Setelah checkout berhasil, ia juga
> memanggil `DELETE /carts/{userId}` untuk mengosongkan keranjang."

---

## 3:15–4:45 — Struktur order-service

*(slide: Lapisan order-service)*

> "Di order-service, saya memisahkan tanggung jawab menjadi beberapa lapisan.
>
> Paling atas ada **routes** dan **controller**. Controller hanya mengurus HTTP: menerima
> request, memilih status code, dan membentuk response. Di dalamnya ada **FormRequest** untuk
> validasi, misalnya `StoreOrderRequest` untuk memastikan `user_id` valid.
>
> Logika bisnisnya ada di **OrderService**. Di sinilah proses checkout, transaksi database, dan
> perhitungan total dilakukan.
>
> Komunikasi ke service lain saya isolasi di folder **Clients**: ada `CartServiceClient` dan
> `ProductServiceClient`. Jadi kalau alamat service berubah, yang diubah hanya client-nya.
>
> Terakhir, ada folder **Exceptions** untuk memetakan error bisnis dan error service menjadi
> status code yang tepat.
>
> Endpoint utamanya ada empat: `POST /orders` untuk checkout, `GET /orders/{id}` untuk detail,
> `GET /orders/user/{userId}` untuk daftar pesanan, dan `PATCH /orders/{id}/pay` untuk
> pembayaran."

---

## 4:45–6:45 — Alur checkout (bagian terpenting)

*(slide: Alur Checkout)*

> "Sekarang saya jelaskan alur checkout, karena ini inti dari pekerjaan saya.
>
> Pertama, frontend mengirim `POST /orders` dengan `user_id`. Request ini divalidasi oleh
> `StoreOrderRequest`.
>
> Kedua, `OrderService` mengambil isi keranjang dari cart-service. Kalau keranjang kosong,
> langsung dikembalikan **409** dengan pesan bahwa tidak ada yang bisa di-checkout.
>
> Ketiga, untuk setiap item, order-service mengambil produk dari product-service. Di sini ada
> dua kemungkinan error. Kalau produknya sudah tidak ada, hasilnya **409**. Kalau stoknya
> kurang, juga **409**, dengan pesan yang menyebut jumlah diminta dan jumlah tersedia.
>
> Keempat, setelah semua item valid, order-service menghitung harga, subtotal, dan total.
>
> Kelima, orders dan order_items disimpan di dalam **satu transaksi database**. Kalau salah
> satu gagal, semuanya di-rollback. Jadi tidak ada pesanan setengah jadi.
>
> Yang penting: nama dan harga produk **disalin** ke `order_items` sebagai snapshot. Jadi kalau
> nanti harga produk berubah, pesanan lama tetap memakai harga saat checkout.
>
> Keenam, setelah pesanan tersimpan, order-service mencoba mengosongkan keranjang. Ini bersifat
> **best effort**. Kalau gagal, pesanan tetap sah, response tetap 201, dan kegagalannya hanya
> dicatat di log.
>
> Terakhir, response 201 berisi pesanan lengkap dengan item-itemnya."

*(buka `order-service/app/Services/OrderService.php`, tunjuk method `checkout()`)*

> "Implementasinya ada di method `checkout()` ini. Bagian `DB::transaction` menjaga order dan
> item tetap konsisten. Bagian `try/catch` di akhir adalah pengosongan keranjang yang bersifat
> best effort."

---

## 6:45–7:45 — Penanganan error

*(slide: Penanganan Error)*

> "Saya memisahkan kesalahan menjadi beberapa kategori.
>
> Kalau input tidak valid, hasilnya **422**. Contohnya `user_id` kosong atau bukan angka.
>
> Kalau request valid tetapi tidak bisa diproses, hasilnya **409**. Contohnya keranjang kosong,
> stok kurang, produk sudah tidak ada, atau pesanan yang sudah PAID mau dibayar lagi.
>
> Kalau service lain tidak bisa dihubungi, hasilnya **503**. Ini penting: 503 menandakan masalah
> infrastruktur, bukan kesalahan user.
>
> Kalau data tidak ditemukan, **404**. Dan semua error dikembalikan sebagai JSON dengan field
> `message`, bukan HTML atau stack trace."

*(tunjukkan contoh response di slide)*

> "Jadi penguji bisa membedakan: 409 itu kesalahan bisnis, 503 itu service pendukung mati."

---

## 7:45–8:45 — Integrasi frontend

*(slide: Frontend)*

> "Untuk mendemokan semuanya, saya membuat frontend React dengan Vite.
>
> Ada lima halaman utama: beranda untuk katalog, detail produk beserta ulasan, keranjang,
> daftar pesanan dengan filter status, dan detail pesanan untuk pembayaran.
>
> Semua URL service saya pusatkan di `src/services/api.js`. Jadi frontend tidak menyebar alamat
> API ke banyak file.
>
> Ada juga `UserContext` untuk memilih user demo 1 sampai 5, dan `CartContext` untuk menjaga
> state keranjang.
>
> Saya juga mengaktifkan CORS di cart-service, review-service, dan order-service. Untuk
> development, semua port localhost diizinkan, supaya kalau Vite pindah dari 5173 ke 5174,
> frontend tetap bisa mengakses API."

---

## 8:45–11:15 — Demo

*(buka terminal dan browser)*

> "Sekarang saya demokan alurnya."

### Demo 1 — Container

```powershell
docker compose ps
```

> "Ada delapan container: empat service dan empat database. Semuanya berjalan."

### Demo 2 — Katalog dan ulasan

*(buka `http://localhost:5173`, tunjuk beranda)*

> "Ini katalog produk. Data dan gambarnya berasal dari product-service. Gambar disimpan sebagai
> Base64 di database.
>
> Saya buka salah satu produk. Detail produk diambil dari product-service, sedangkan ulasannya
> diambil dari review-service. Dua service berbeda, dua database berbeda."

### Demo 3 — Keranjang

*(tambah produk ke keranjang, buka halaman keranjang)*

> "Saya tambahkan produk ke keranjang. Data ini disimpan oleh cart-service. Badge keranjang
> memakai total quantity dari cart-service."

### Demo 4 — Checkout

*(klik Buat Pesanan)*

> "Sekarang saya checkout. Di balik layar, order-service mengambil keranjang, memvalidasi produk
> dan stok, menghitung total, lalu menyimpan pesanan. Setelah itu keranjang dikosongkan.
>
> Halaman ini adalah detail pesanan yang baru dibuat. Statusnya PENDING."

### Demo 5 — Daftar dan pembayaran

*(buka halaman Pesanan, filter PENDING, buka detail, klik Bayar)*

> "Di halaman pesanan, daftar diurutkan dari yang terbaru dan bisa difilter berdasarkan status.
>
> Saya buka detail pesanan dan klik Bayar. Status berubah dari PENDING menjadi PAID. Kalau saya
> coba bayar lagi, sistem akan menolak dengan status 409."

### Demo 6 — Bukti database

```powershell
docker compose exec order-db mysql -uappuser -papppassword orderdb `
  -e "SELECT id, user_id, status, total_amount FROM orders ORDER BY id DESC LIMIT 3;"
```

> "Ini membuktikan pesanan benar-benar tersimpan di database order, bukan hanya di state
> frontend."

### Demo error (opsional, kalau waktu cukup)

```powershell
curl.exe -X POST http://localhost:3003/orders -H "Content-Type: application/json" -d "{}"
```

> "Body tidak valid menghasilkan 422 dengan detail field yang salah."

```powershell
docker compose stop product-services
curl.exe -X POST http://localhost:3003/orders -H "Content-Type: application/json" -d "{\"user_id\":1}"
docker compose start product-services
```

> "Kalau product-service dimatikan, hasilnya 503 dengan pesan yang jelas. Bukan error 500."

---

## 11:15–12:00 — Keputusan desain, keterbatasan, penutup

*(slide: Keputusan Desain & Keterbatasan)*

> "Ada beberapa keputusan desain yang saya ambil.
>
> **Pertama, snapshot.** Nama dan harga produk disalin ke order_items, supaya riwayat pesanan
> tidak berubah saat harga produk berubah.
>
> **Kedua, transaksi.** Orders dan order_items disimpan sekaligus, sehingga tidak ada pesanan
> setengah jadi.
>
> **Ketiga, best effort untuk keranjang.** Karena keranjang ada di service lain, kegagalan
> mengosongkan keranjang tidak boleh membatalkan pesanan.
>
> **Keempat, timeout lima detik tanpa retry.** Retry otomatis berisiko membuat pesanan ganda.
>
> Saya juga menyadari keterbatasannya: belum ada idempotency key, stok belum dikurangi, belum
> ada autentikasi, dan belum ada automated test khusus order-service. Itu menjadi rencana
> pengembangan berikutnya.
>
> Kesimpulannya, order-service berhasil mengorkestrasi checkout dari keranjang sampai
> pembayaran, dengan pemisahan tanggung jawab yang jelas, transaksi database, dan penanganan
> error yang eksplisit.
>
> Terima kasih, saya siap menerima pertanyaan."

---

# B. Kalau penguji minta penjelasan kode

## B.1 `order-service/routes/api.php`

> "Route order-service sengaja tanpa prefix `/api`. Jadi endpoint-nya `/orders`, bukan
> `/api/orders`. Route `/orders/user/{userId}` didaftarkan sebelum `/orders/{id}` agar tidak
> ambigu."

Isi penting:

```php
Route::get('/orders/user/{userId}', [OrderController::class, 'byUser'])->whereNumber('userId');
Route::patch('/orders/{id}/pay', [OrderController::class, 'pay'])->whereNumber('id');
Route::get('/orders/{id}', [OrderController::class, 'show'])->whereNumber('id');
Route::post('/orders', [OrderController::class, 'store']);
```

## B.2 `order-service/app/Http/Controllers/OrderController.php`

> "Controller hanya menerjemahkan hasil service menjadi HTTP response. Exception bisnis
> dipetakan ke 409, exception service ke 503, dan error tak terduga ke 500."

## B.3 `order-service/app/Services/OrderService.php`

Method `checkout()` melakukan:

1. `CartServiceClient::getCart()`.
2. Cek keranjang kosong.
3. Loop item → `ProductServiceClient::getProduct()`.
4. Cek produk null dan stok.
5. Hitung `unitPrice`, `subtotal`, `totalAmount`.
6. `DB::transaction()` → `Order::create()` + `items()->createMany()`.
7. `clearCart()` dalam `try/catch` + `Log::warning`.
8. `toPayload()`.

> "Intinya: validasi dulu, baru simpan. Semua yang berhubungan dengan uang dihitung di service,
> bukan di controller."

## B.4 Model

- `Order` → `hasMany(OrderItem)`.
- `OrderItem` → `belongsTo(Order)`, menyimpan snapshot `product_name`, `unit_price`, `quantity`,
  `subtotal`.

## B.5 Frontend

- `src/services/api.js` → `checkoutOrder()`, `getOrders()`, `getOrder()`, `payOrder()`.
- `src/pages/CartPage.jsx` → `handleCheckout()` memanggil checkout, refresh keranjang, lalu
  navigasi ke `/orders/{id}`.
- `src/pages/OrdersPage.jsx` → daftar + filter status.
- `src/pages/OrderDetailPage.jsx` → detail + tombol bayar.

## B.6 Folder penting

| Folder | Penjelasan singkat |
|---|---|
| `product-service/` | Katalog produk, gambar Base64, MySQL |
| `cart-service/` | Keranjang per user, PostgreSQL |
| `review-service/` | Ulasan & rating, MongoDB |
| `order-service/` | Checkout & pesanan, MySQL |
| `ecommerce-ui/` | Frontend React untuk demo |
| `database/` | `init.sql` + seed gambar Base64 |
| `product-images/` | Gambar 800×800 sumber SQL |
| `docker-compose.yml` | Orkestrasi 8 container |

---

# C. Skrip versi 5 menit

> "Proyek saya adalah sistem e-commerce microservices dengan empat service: product, cart,
> review, dan order. Masing-masing punya database sendiri. Tidak ada API Gateway; frontend
> React memanggil tiap service lewat HTTP.
>
> Fokus saya di order-service. Controller hanya mengurus HTTP, service mengurus logika bisnis,
> dan client mengurus komunikasi ke service lain.
>
> Saat checkout, order-service mengambil keranjang dari cart-service, memvalidasi setiap produk
> ke product-service, menghitung total, lalu menyimpan orders dan order_items dalam satu
> transaksi. Nama dan harga disalin sebagai snapshot. Setelah itu keranjang dikosongkan secara
> best effort.
>
> Saya demokan alurnya: pilih user, buka produk, tambah ke keranjang, checkout, lalu bayar.
> Setelah itu saya tunjukkan data pesanan di database.
>
> Keputusan pentingnya: snapshot untuk integritas riwayat, transaksi untuk mencegah pesanan
> setengah jadi, dan pemetaan error 409/503 yang eksplisit. Keterbatasannya: belum ada
> idempotency, pengurangan stok, dan automated test. Terima kasih."

---

# D. Skrip menjalankan project

## Pertama kali

```powershell
cd D:\mi-pdsku
docker compose up -d --build
docker compose ps
```

Tunggu sampai semua container `Up`/`healthy`.

```powershell
cd D:\mi-pdsku\ecommerce-ui
npm install
npm run dev
```

Buka `http://localhost:5173`.

## Menjalankan ulang

```powershell
cd D:\mi-pdsku
docker compose up -d

cd ecommerce-ui
npm run dev
```

## Menghentikan

```powershell
cd D:\mi-pdsku
docker compose down
```

## Reset data

```powershell
cd D:\mi-pdsku
docker compose down -v
docker compose up -d --build
```

## Cek cepat service

```powershell
curl.exe http://localhost:3000/healt
curl.exe http://localhost:3001/carts/1
curl.exe http://localhost:3002/health
curl.exe http://localhost:3003/health
```

---

# E. Jawaban singkat untuk pertanyaan sulit

| Pertanyaan | Jawaban |
|---|---|
| Kenapa tidak pakai API Gateway? | Untuk kesederhanaan demo. Gateway berguna untuk auth, rate limit, dan satu pintu masuk, tetapi menambah komponen. |
| Kenapa database dipisah? | Agar batas data tiap service jelas. Trade-off: konsistensi antar service tidak bisa satu transaksi. |
| Kalau product-service mati? | Client melempar exception → controller membalas 503; pesanan tidak dibuat. |
| Harga berubah setelah checkout? | Tidak berpengaruh; order_items menyimpan snapshot harga. |
| Keranjang gagal dikosongkan? | Pesanan tetap 201; kegagalan dicatat sebagai warning. |
| Bisa pesan dobel? | Bisa, karena belum ada idempotency key. Ini keterbatasan yang disadari. |
| Stok berkurang? | Belum; stok hanya divalidasi. Pengurangan butuh reservasi agar tidak oversell. |
| Kenapa gambar Base64? | Menyederhanakan demo tanpa object storage. Trade-off: response lebih besar. |
| Kenapa tanpa `/api`? | Mengikuti kontrak service yang sudah ada; `apiPrefix: ''`. |
| Apa pengembangan berikutnya? | Automated test, idempotency, reservasi stok, autentikasi, pagination, observability. |

---

# F. Tiga kalimat kunci

Kalau lupa semua saat presentasi, ucapkan ini:

1. "Empat service, empat database, komunikasi HTTP, tanpa API Gateway."
2. "Checkout: ambil keranjang → validasi produk dan stok → simpan order dan item dalam satu transaksi → kosongkan keranjang best effort."
3. "Error bisnis 409, error infrastruktur 503, dan riwayat pesanan dijaga lewat snapshot."
