# PRESENTASI.md — Panduan Presentasi Proyek

Dokumen ini membantu kamu menjelaskan proyek saat presentasi/demo. Isinya: alur slide,
catatan bicara, naskah 5 menit, langkah demo, dan bank pertanyaan.

> Untuk perintah teknis yang lebih lengkap, lihat [`DEMO.md`](DEMO.md).
> Untuk skrip kata demi kata yang siap dibaca, lihat [`SKRIP_PRESENTASI.md`](SKRIP_PRESENTASI.md).

---

## 0. Pilih durasi

| Durasi | Yang dipakai |
|---|---|
| **5 menit** | Ringkasan 30 detik + slide 3, 6, 9 + demo singkat |
| **10 menit** | Slide 1–10 + demo 4 menit |
| **15 menit** | Semua slide + demo lengkap + error scenario + Q&A |

Saran: **10–12 menit** paling aman.

---

## 1. Ringkasan 30 detik (hafalkan)

> "Proyek ini adalah sistem e-commerce sederhana dengan arsitektur microservices. Ada empat
> service: product, cart, review, dan order. Masing-masing punya database sendiri dan
> berkomunikasi lewat HTTP JSON. Fokus pekerjaan saya ada di **order-service**: checkout dari
> keranjang, daftar pesanan, detail pesanan, dan pembayaran. Saya juga membuat frontend React
> untuk mendemokan seluruh alur, serta menangani CORS dan dokumentasi demo."

---

## 2. Struktur slide & catatan bicara

### Slide 1 — Judul

**Isi slide:**

- Judul proyek: *E-commerce Microservices*
- Nama dan NIM
- Fokus: Order Service + Frontend Demo

**Yang diucapkan:**

> "Selamat pagi/siang. Saya [nama], NIM [nim]. Hari ini saya akan menjelaskan proyek
> e-commerce berbasis microservices yang saya bangun, dengan fokus pada order-service dan
> integrasinya ke frontend."

---

### Slide 2 — Latar belakang & tujuan

**Isi slide:**

- Sistem e-commerce dipecah menjadi beberapa service.
- Setiap service punya tanggung jawab dan database sendiri.
- Fokus UTS: order-service.
- Tujuan: alur checkout sampai pembayaran bisa didemokan end-to-end.

**Yang diucapkan:**

> "Tujuannya bukan membuat aplikasi e-commerce lengkap, tetapi menunjukkan bagaimana beberapa
> service yang terpisah bisa bekerja sama menyelesaikan satu transaksi. Saya memilih
> order-service karena di sinilah integrasi paling kompleks terjadi: mengambil keranjang,
> memvalidasi produk, menghitung total, menyimpan pesanan, lalu mengosongkan keranjang."

---

### Slide 3 — Arsitektur sistem

**Isi slide:** diagram sederhana.

```
Browser / ecommerce-ui (:5173)
   │
   ├──▶ product-service  :3000  (Node/Express) ──▶ product-db  (MySQL)
   ├──▶ cart-service     :3001  (Laravel)      ──▶ cart-db     (PostgreSQL)
   ├──▶ review-service   :3002  (Flask)        ──▶ review-db   (MongoDB)
   └──▶ order-service    :3003  (Laravel)      ──▶ order-db    (MySQL)
                                │
                                ├── GET /carts/{userId}    → cart-service
                                ├── DELETE /carts/{userId} → cart-service
                                └── GET /products/{id}     → product-service
```

**Yang diucapkan:**

> "Ada empat service dan empat database. Tidak ada API Gateway; frontend memanggil tiap
> service langsung. order-service berperan sebagai orkestrator saat checkout: ia memanggil
> cart-service dan product-service lewat HTTP, bukan mengakses database mereka."

Poin yang ditekan:

- **Database terpisah** → tidak ada coupling schema.
- **Komunikasi HTTP JSON** → kontrak antar service jelas.
- **Tanpa gateway** → lebih sederhana untuk skala demo; trade-off dibahas di Q&A.

---

### Slide 4 — Pembagian service

**Isi slide:** tabel.

| Service | Tanggung jawab | Database | Port |
|---|---|---|---|
| product-service | Katalog, harga, stok, gambar | MySQL | 3000 |
| cart-service | Keranjang per user | PostgreSQL | 3001 |
| review-service | Ulasan & rating | MongoDB | 3002 |
| order-service | Checkout, pesanan, pembayaran | MySQL | 3003 |
| ecommerce-ui | Frontend demo | — | 5173 |

**Yang diucapkan:**

> "Setiap service menggunakan teknologi dan database yang berbeda. Ini menunjukkan
> polyglot persistence: pilihan database disesuaikan dengan kebutuhan service. Misalnya
> review memakai MongoDB karena datanya fleksibel, sedangkan order memakai MySQL karena
> butuh transaksi yang ketat."

---

### Slide 5 — Fokus: order-service

**Isi slide:** lapisan kode.

```
routes/api.php
  └── OrderController        (HTTP: status code, message)
        ├── StoreOrderRequest / ListOrdersRequest   (validasi)
        ├── OrderService                            (logika bisnis + transaksi)
        │     ├── Order, OrderItem
        │     ├── ProductServiceClient
        │     └── CartServiceClient
        └── Exceptions                              (404/409/503/500)
```

Endpoint:

- `POST /orders` — checkout
- `GET /orders/{id}` — detail
- `GET /orders/user/{userId}?status=` — daftar + filter
- `PATCH /orders/{id}/pay` — bayar

**Yang diucapkan:**

> "Saya memisahkan tanggung jawab dengan jelas. Controller hanya mengurus HTTP: status code
> dan bentuk response. Validasi ada di FormRequest. Logika bisnis dan transaksi ada di
> OrderService. Komunikasi ke service lain diisolasi di folder Clients. Tujuannya agar kode
> mudah diuji dan tidak bercampur."

---

### Slide 6 — Alur checkout (slide paling penting)

**Isi slide:** langkah bernomor.

```
POST /orders { user_id }
  1. Validasi user_id
  2. GET cart-service /carts/{userId}
  3. Keranjang kosong? → 409
  4. Untuk setiap item:
       GET product-service /products/{id}
       produk tidak ada? → 409
       stok kurang?     → 409
       hitung subtotal
  5. DB::transaction:
       INSERT orders
       INSERT order_items (snapshot)
  6. DELETE cart-service /carts/{userId}  (best effort)
  7. Response 201
```

**Yang diucapkan:**

> "Ini alur utama yang saya kerjakan. order-service membaca keranjang, lalu memvalidasi setiap
> produk ke product-service. Setelah semua valid, orders dan order_items disimpan dalam satu
> transaksi. Nama dan harga produk disalin sebagai snapshot. Setelah itu keranjang dikosongkan
> secara best effort: kalau gagal, pesanan tetap sah dan kegagalannya hanya dicatat di log."

Jika ingin menunjukkan kode, buka `order-service/app/Services/OrderService.php`, method
`checkout()`.

---

### Slide 7 — Penanganan error

**Isi slide:** tabel status.

| Kondisi | Status | Contoh pesan |
|---|---|---|
| Body tidak valid | 422 | `Field user_id wajib diisi` |
| Keranjang kosong | 409 | `Keranjang kosong...` |
| Stok kurang | 409 | `Stok ... tidak mencukupi` |
| Produk sudah tidak ada | 409 | `Produk ... sudah tidak tersedia` |
| Service lain mati | 503 | `Product service tidak dapat dihubungi` |
| Pesanan tidak ada | 404 | `Pesanan dengan id ... tidak ditemukan` |
| Bayar pesanan PAID | 409 | `Hanya pesanan PENDING...` |
| Error tak terduga | 500 | pesan umum + detail hanya saat debug |

**Yang diucapkan:**

> "Saya membedakan kesalahan bisnis dan kesalahan infrastruktur. Keranjang kosong atau stok
> kurang adalah 409, karena request-nya valid tetapi tidak bisa diproses. Kalau service lain
> tidak bisa dihubungi, itu 503. Semua error dikembalikan sebagai JSON dengan field `message`,
> bukan HTML atau stack trace."

---

### Slide 8 — Integrasi frontend

**Isi slide:**

- React 19 + Vite, React Router.
- Halaman: Home, Detail Produk, Keranjang, Pesanan, Detail Pesanan.
- `src/services/api.js` = pusat URL dan endpoint.
- `UserContext` = pemilih user demo 1–5.
- `CartContext` = state keranjang.
- CORS aktif di cart/review/order.

**Yang diucapkan:**

> "Frontend memanggil keempat service secara langsung. Semua URL dan endpoint saya pusatkan di
> `services/api.js`, jadi kalau alamat service berubah, cukup ubah satu tempat. Setelah
> checkout, frontend membuka halaman detail pesanan yang baru dibuat. Pesanan PENDING bisa
> langsung dibayar dari halaman itu."

---

### Slide 9 — Demo

**Isi slide:** checklist demo.

1. `docker compose ps` — 8 container.
2. Buka `http://localhost:5173`.
3. Katalog + detail produk + ulasan.
4. Tambah ke keranjang.
5. Checkout.
6. Daftar pesanan + filter status.
7. Detail + bayar.
8. Tunjukkan data di database.

**Yang diucapkan:**

> "Saya akan mendemokan alur utama: dari melihat produk, menambah ke keranjang, checkout,
> sampai membayar pesanan. Setelah itu saya tunjukkan bahwa data pesanan benar-benar tersimpan
> di database order."

Detail langkah ada di bagian 4 dokumen ini.

---

### Slide 10 — Keputusan desain

**Isi slide:**

| Keputusan | Alasan |
|---|---|
| Snapshot nama & harga di `order_items` | Harga produk berubah tidak mengubah pesanan lama |
| `DB::transaction` | Order dan item tersimpan sekaligus atau tidak sama sekali |
| Clear cart best effort | Keranjang ada di service lain; gagal clear tidak boleh membatalkan order |
| Timeout 5 detik, tanpa retry | Retry checkout berisiko membuat pesanan ganda |
| Eager loading `with('items')` | Menghindari N+1 query |
| Tanpa prefix `/api` | Mengikuti kontrak service yang sudah ada |

**Yang diucapkan:**

> "Keputusan paling penting adalah snapshot dan transaksi. Snapshot menjaga integritas riwayat
> pesanan. Transaksi memastikan tidak ada pesanan setengah jadi. Untuk pengosongan keranjang,
> saya memilih best effort karena tidak ada distributed transaction antar service."

---

### Slide 11 — Tantangan & solusi

**Isi slide:**

| Tantangan | Solusi |
|---|---|
| Service lain mati saat checkout | Client HTTP + exception → 503, bukan 500 |
| CORS frontend | Config per service; semua port localhost diizinkan untuk dev |
| Vite pindah port 5173 → 5174 | `strictPort: true` + CORS localhost fleksibel |
| MySQL hanya seed sekali | Dokumentasi `down -v` untuk reset |
| order-service tanpa `/api` | `apiPrefix: ''`, didokumentasikan |
| Build Docker membawa file tak perlu | `.dockerignore` |

**Yang diucapkan:**

> "Tantangan terbesarnya bukan hanya membuat fitur berjalan, tetapi membuat kegagalan tetap
> bisa dijelaskan. Misalnya saat product-service mati, order-service harus membalas 503 dengan
> pesan yang jelas, bukan error 500 yang membingungkan."

---

### Slide 12 — Keterbatasan & pengembangan

**Isi slide:**

Keterbatasan:

- Tanpa autentikasi; `user_id` dipercaya dari request.
- Stok hanya divalidasi, belum dikurangi.
- Tanpa idempotency key; request ganda bisa membuat dua pesanan.
- Tanpa pagination pada daftar pesanan.
- Belum ada automated test khusus order-service.

Rencana pengembangan:

- Idempotency key + reservasi stok.
- Automated test (feature test checkout, pay, filter).
- API Gateway + autentikasi.
- Message broker/outbox untuk konsistensi antar service.
- Observability: structured log, tracing.

**Yang diucapkan:**

> "Saya menyadari beberapa keterbatasan. Yang paling penting adalah belum ada idempotency dan
> pengurangan stok. Untuk pengembangan berikutnya, saya akan mulai dari automated test dan
> idempotency, karena itu yang paling berdampak pada keandalan checkout."

---

### Slide 13 — Penutup

**Isi slide:**

- 4 service, 4 database, 1 compose.
- order-service: checkout, daftar, detail, bayar.
- Frontend React untuk demo end-to-end.
- Error dipetakan eksplisit; keputusan desain terdokumentasi.

**Yang diucapkan:**

> "Kesimpulannya, proyek ini menunjukkan bagaimana service yang terpisah bisa bekerja sama
> menyelesaikan checkout, dengan pemisahan tanggung jawab yang jelas dan penanganan error yang
> eksplisit. Terima kasih, saya siap menerima pertanyaan."

---

## 3. Naskah 5 menit (ringkas)

### Menit 1 — Pembuka & arsitektur

> "Proyek saya adalah sistem e-commerce microservices dengan empat service: product, cart,
> review, dan order. Masing-masing punya database sendiri. Tidak ada API Gateway; frontend
> React memanggil tiap service lewat HTTP. Fokus saya ada di order-service."

### Menit 2 — Order-service

> "Di order-service, controller hanya mengurus HTTP, service mengurus logika bisnis, dan client
> mengurus komunikasi ke service lain. Endpoint utamanya: checkout, detail pesanan, daftar
> pesanan per user, dan pembayaran."

### Menit 3 — Alur checkout

> "Saat checkout, order-service mengambil keranjang dari cart-service, memvalidasi setiap produk
> ke product-service, menghitung total, lalu menyimpan orders dan order_items dalam satu
> transaksi. Nama dan harga disalin sebagai snapshot. Setelah itu keranjang dikosongkan secara
> best effort."

### Menit 4 — Demo

> "Saya demokan: pilih user, buka produk, tambah ke keranjang, checkout, lalu bayar. Setelah
> itu saya tunjukkan data pesanan di database."

### Menit 5 — Penutup

> "Keputusan pentingnya: snapshot untuk integritas riwayat, transaksi untuk mencegah pesanan
> setengah jadi, dan pemetaan error 409/503 yang eksplisit. Keterbatasannya: belum ada
> idempotency, pengurangan stok, dan automated test."

---

## 4. Demo 5 menit (langkah + kalimat)

### Persiapan (sebelum masuk)

```powershell
docker compose ps
cd D:\mi-pdsku\ecommerce-ui
npm run dev
```

Buka `http://localhost:5173`.

### Langkah demo

1. **Tunjukkan container**

   ```powershell
   docker compose ps
   ```

   > "Ada 8 container: 4 service dan 4 database."

2. **Katalog**

   Buka beranda.

   > "Produk dan gambar diambil dari product-service. Gambar disimpan sebagai Base64 di
   > database."

3. **Detail produk + ulasan**

   Klik salah satu produk.

   > "Detail produk dari product-service, ulasannya dari review-service. Dua service berbeda,
   > dua database berbeda."

4. **Tambah ke keranjang**

   Atur quantity → **Tambah ke keranjang** → buka keranjang.

   > "cart-service menyimpan item per user. Badge keranjang memakai total quantity."

5. **Checkout**

   Klik **Buat pesanan**.

   > "Sekarang order-service mengambil keranjang, memvalidasi produk dan stok, lalu menyimpan
   > pesanan. Keranjang dikosongkan setelah pesanan tersimpan."

6. **Daftar & filter**

   Buka **Pesanan** → coba filter PENDING/PAID.

   > "Daftar pesanan diurutkan terbaru di atas dan bisa difilter berdasarkan status."

7. **Bayar**

   Buka detail pesanan → **Bayar**.

   > "Hanya pesanan PENDING yang bisa dibayar. Setelah dibayar, statusnya menjadi PAID."

8. **Bukti database**

   ```powershell
   docker compose exec order-db mysql -uappuser -papppassword orderdb `
     -e "SELECT id, user_id, status, total_amount FROM orders ORDER BY id DESC LIMIT 3;"
   ```

   > "Pesanan benar-benar tersimpan, bukan hanya di state frontend."

### Demo error (kalau waktu cukup)

```powershell
curl.exe -X POST http://localhost:3003/orders -H "Content-Type: application/json" -d "{}"
```

> "Body tidak valid menghasilkan 422 dengan detail field."

```powershell
docker compose stop product-services
curl.exe -X POST http://localhost:3003/orders -H "Content-Type: application/json" -d "{\"user_id\":1}"
docker compose start product-services
```

> "Kalau product-service mati, hasilnya 503, bukan 500. Ini membedakan kesalahan bisnis dan
> infrastruktur."

---

## 5. Bank pertanyaan & jawaban

**1. Kenapa memakai microservices, bukan monolith?**

> "Untuk menunjukkan pemisahan tanggung jawab dan komunikasi antar service. Trade-off-nya
> lebih kompleks: butuh penanganan error jaringan, CORS, dan konsistensi data. Untuk skala
> kecil, monolith sebenarnya lebih sederhana."

**2. Kenapa database-nya dipisah?**

> "Supaya tiap service punya batas data yang jelas dan bisa berubah tanpa mengganggu service
> lain. Konsekuensinya, konsistensi antar service tidak bisa mengandalkan satu transaksi
> database."

**3. Bagaimana order-service mengambil data produk?**

> "Lewat HTTP client ke `GET /products/{id}`. order-service tidak membuka database
> product-service."

**4. Apa yang terjadi kalau product-service mati?**

> "Client melempar exception, controller memetakannya menjadi 503 dengan pesan yang jelas.
> Pesanan tidak dibuat, jadi tidak ada data setengah jadi."

**5. Kenapa harga disalin ke order_items?**

> "Supaya riwayat pesanan tetap benar meskipun harga produk berubah. Ini snapshot saat
> checkout."

**6. Kenapa keranjang tidak dihapus dalam transaksi yang sama?**

> "Karena keranjang ada di service dan database lain. Tidak ada distributed transaction di
> sini, jadi pengosongan keranjang dibuat best effort; kalau gagal, pesanan tetap sah dan
> kegagalannya dicatat."

**7. Bagaimana mencegah pesanan ganda?**

> "Saat ini belum dicegah. Belum ada idempotency key. Kalau request dikirim dua kali, bisa
> terbentuk dua pesanan. Ini salah satu prioritas pengembangan berikutnya."

**8. Apakah stok berkurang setelah checkout?**

> "Belum. Stok hanya divalidasi. Pengurangan stok butuh koordinasi dengan product-service dan
> mekanisme reservasi agar tidak oversell."

**9. Kenapa order-service tidak memakai prefix `/api`?**

> "Mengikuti kontrak service yang sudah ada. Di `bootstrap/app.php` saya set `apiPrefix: ''`,
> jadi endpoint-nya `/orders`, bukan `/api/orders`."

**10. Bagaimana CORS ditangani?**

> "CORS dikonfigurasi di cart, review, dan order service. Untuk development, semua port
> localhost diizinkan supaya Vite tetap bisa dipakai kalau port 5173 bergeser."

**11. Kenapa gambar disimpan Base64, bukan file upload?**

> "Untuk menyederhanakan demo: tidak perlu object storage atau endpoint file. Trade-off-nya,
> response jadi lebih besar. Untuk produksi, object storage lebih tepat."

**12. Apa yang akan ditingkatkan?**

> "Automated test, idempotency key, reservasi/pengurangan stok, autentikasi, pagination, dan
> observability. Kalau skalanya membesar, API Gateway dan message broker akan dipertimbangkan."

---

## 6. Antisipasi masalah saat demo

| Gejala | Tindakan cepat |
|---|---|
| UI tidak bisa memuat data | Cek `docker compose ps`; pastikan backend hidup |
| CORS error | Pastikan membuka `localhost`, bukan IP LAN; reload |
| Vite pindah port | Tutup server lama; `strictPort` akan memakai 5173 |
| Gambar placeholder | `docker compose down -v` lalu `up --build -d` |
| Order-service 500 | `docker compose logs -f order-service` |
| Demo checkout gagal karena keranjang kosong | Tambah item dulu, atau gunakan user lain |
| Waktu habis | Lewati demo error; langsung ke bukti database dan penutup |

---

## 7. Checklist sebelum presentasi

- [ ] `docker compose up -d` sudah jalan; 8 container sehat.
- [ ] `npm run dev` jalan di `http://localhost:5173`.
- [ ] Sudah pilih user demo dan siapkan keranjang berisi 1–2 produk.
- [ ] Ada satu pesanan `PENDING` untuk demo pembayaran.
- [ ] Terminal siap untuk `docker compose ps` dan query MySQL.
- [ ] `DEMO.md` terbuka sebagai cadangan perintah.
- [ ] Hafalkan ringkasan 30 detik dan alur checkout 6 langkah.
- [ ] Siapkan jawaban untuk idempotency, stok, dan CORS.

---

## 8. Tiga kalimat kunci (kalau lupa semua)

1. **Arsitektur:** "Empat service, empat database, komunikasi HTTP, tanpa API Gateway."
2. **Checkout:** "Ambil keranjang → validasi produk & stok → simpan order + item dalam satu transaksi → kosongkan keranjang best effort."
3. **Kualitas:** "Error bisnis 409, error infrastruktur 503, dan riwayat pesanan dijaga lewat snapshot."
