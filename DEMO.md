# Skrip Demo — MIMO E-Commerce (5–7 menit)

Dokumen ini dipakai saat presentasi Main App (React UI) UTS Microservices.
Alur demo: **lihat produk → baca ulasan → masukkan keranjang → checkout → bayar pesanan**.
Fokus penilaian ada di **order-service**, jadi porsi terbesar demo ada di langkah pesanan.

---

## 0. Checklist sebelum kelas (T-15 menit)

Kerjakan berurutan, centang satu per satu.

- [ ] Docker Desktop sudah menyala dan benar-benar siap (ikon whale tidak animasi).
- [ ] Semua container jalan: `docker compose up -d`
- [ ] Empat service merespons (lihat perintah di bawah).
- [ ] Frontend jalan: `cd ecommerce-ui` lalu `npm run dev`.
- [ ] Browser dibuka di `http://localhost:5173`, **bukan** `127.0.0.1` kalau ada masalah CORS.
- [ ] Pilih **User 1** di dropdown kanan atas.
- [ ] Keranjang User 1 kosong (badge keranjang `0`).
- [ ] Zoom browser 100%, mode full screen (F11) supaya teks terbaca proyektor.
- [ ] Notifikasi Windows/WhatsApp dimatikan (Focus Assist).
- [ ] Siapkan 2 tab: **tab 1** aplikasi, **tab 2** terminal untuk demo endpoint.
- [ ] Commit terakhir sudah di-push ke GitHub (`git push origin main`).

### Perintah cek cepat (PowerShell)

```powershell
docker compose ps
```

```powershell
foreach ($u in 'http://localhost:3000/products','http://localhost:3001/carts/1',
               'http://localhost:3002/health','http://localhost:3003/health') {
  try { $r = Invoke-WebRequest $u -UseBasicParsing -TimeoutSec 10; "$u -> $($r.StatusCode)" }
  catch { "$u -> GAGAL" }
}
```

Semua harus `200`. Kalau `order-service` gagal, lihat bagian **5. Rencana cadangan**.

### Reset data demo (kalau sudah latihan)

Latihan akan membuat pesanan baru dan mengosongkan keranjang. Sebelum tampil, kembalikan ke kondisi awal:

```powershell
# hapus pesanan hasil latihan (id 16 ke atas; data asli id 1-15 dibiarkan)
docker exec mi-pdsku-order-db-1 sh -c "mysql -uappuser -papppassword orderdb -e 'delete from orders where id > 15;'"

# pastikan keranjang User 1 kosong
Invoke-WebRequest -Method Delete 'http://localhost:3001/carts/1' -UseBasicParsing | Out-Null
```

Lalu **refresh browser** dan pilih ulang User 1.

---

## 1. Kondisi data yang diharapkan

| Data | Nilai | Dipakai untuk |
|---|---|---|
| Produk di beranda | 10 produk | Demo katalog |
| Keyboard Mekanik (id 1) | Rp750.000, stok 10 | Demo detail produk |
| Ulasan produk 1 | 3 ulasan, rata-rata 4,0 | Demo review-service |
| Pesanan User 1 | 2 pesanan, keduanya **Dibayar** | Demo riwayat pesanan |
| Keranjang User 1 | kosong | Titik awal demo |

Kalau angka berbeda (misalnya ulasan bertambah), **tidak masalah** — sampaikan apa adanya, jangan menyebut angka hafalan.

---

## 2. Skrip presentasi menit demi menit

Total ±6 menit 50 detik. Bagian dalam tanda kutip adalah **kalimat yang diucapkan**; sisanya instruksi untuk Anda.

### 0:00 – 0:40 — Pembuka

**Layar:** beranda (`/`), sudah termuat penuh.

> "Selamat pagi. Saya **[nama]**, NIM **[NIM]**. Saya akan mendemokan Main App React UI dari
> sistem e-commerce microservices MIMO. Di belakang layar ini ada empat service yang berjalan
> terpisah: product-service di port 3000, cart-service 3001, review-service 3002, dan
> order-service 3003. Fokus UTS saya ada di **order-service**, jadi demo akan saya arahkan ke
> alur pesanan: dari produk masuk keranjang, sampai pesanan dibayar."

**Jangan** buka slide dulu. Langsung ke aplikasi — ini demo, bukan presentasi teori.

### 0:40 – 1:40 — Beranda & katalog

**Aksi:** scroll pelan ke bawah sampai grid produk, lalu naik lagi.

> "Halaman ini mengambil data langsung dari product-service lewat `GET /products` — tanpa API
> gateway, jadi frontend memanggil tiap service sesuai domainnya. Yang tampil 10 produk beserta
> harga dan stok asli dari database. Rating bintang di tiap kartu diambil terpisah dari
> review-service; kalau review-service lambat, katalog tetap tampil karena rating dimuat
> paralel dan kegagalannya tidak memblokir halaman."

**Poin teknis yang bisa disebut:** skeleton loading saat data belum siap; error state dengan tombol "Coba lagi".

### 1:40 – 2:40 — Detail produk & ulasan

**Aksi:** klik kartu **Keyboard Mekanik**.

> "Halaman detail memanggil `GET /products/1` dan `GET /reviews/product/1` secara terpisah.
> Harganya Rp750.000, stok 10, dan rating 4,0 dari 3 ulasan. Ulasan ini milik review-service
> yang memakai database sendiri — jadi satu halaman bisa mengambil data dari dua service
> sekaligus."

**Aksi:** scroll ke bagian ulasan, tunjuk daftar ulasan dan form "Beri ulasan".

> "User juga bisa menambah ulasan; form ini mengirim `POST /reviews` dan daftar langsung
> di-refresh tanpa reload halaman."

**Aksi:** klik **Masukkan ke keranjang**.

> "Saya masukkan 1 unit. Yang berubah adalah badge keranjang di kanan atas — dari 0 jadi 1.
> Itu tanda cart-service menyimpan itemnya."

### 2:40 – 3:30 — Keranjang & checkout

**Aksi:** klik ikon keranjang.

> "Di keranjang, cart-service hanya menyimpan `product_id` dan jumlahnya. Nama dan harga produk
> tetap diambil dari product-service, jadi kalau harga berubah, total di keranjang ikut
> menyesuaikan. Total sekarang Rp750.000."

**Aksi:** tunjuk tombol **Buat pesanan**, lalu klik.

> "Tombol ini memanggil `POST /orders` ke order-service. Di dalamnya order-service melakukan
> tiga hal: mengambil isi keranjang dari cart-service, memvalidasi stok dan harga ke
> product-service, lalu menyimpan pesanan beserta snapshot itemnya ke database order. Setelah
> itu keranjang dikosongkan."

**Tunggu redirect.** Jangan bicara saat loading — beri waktu ±2 detik.

### 3:30 – 5:10 — Pesanan: daftar, filter, detail, bayar

**Layar:** halaman detail pesanan otomatis terbuka.

> "Pesanan berhasil dibuat. Perhatikan tiga hal: notifikasi hijau 'Pesanan berhasil dibuat',
> statusnya masih **Menunggu pembayaran**, dan badge keranjang sudah kembali ke 0 karena
> keranjang dikosongkan."

**Aksi:** klik **Daftar pesanan**.

> "Di halaman Pesanan ada riwayat milik user yang sedang aktif. User 1 sebelumnya sudah punya
> dua pesanan, keduanya berstatus Dibayar, dan sekarang bertambah satu yang masih menunggu
> pembayaran."

**Aksi:** klik filter **Menunggu pembayaran**.

> "Filter ini dikerjakan di sisi server lewat query `?status=PENDING`, bukan disaring di
> browser. Jadi hasilnya tetap benar walaupun datanya ribuan."

**Aksi:** klik **Lihat detail** pada pesanan yang menunggu.

> "Detail pesanan menampilkan snapshot item: nama produk, harga saat checkout, jumlah, dan
> subtotal. Ini penting — snapshot membuat riwayat pesanan tidak berubah walaupun nanti harga
> produk di katalog naik."

**Aksi:** klik **Bayar sekarang**.

> "Pembayaran memanggil `PATCH /orders/{id}/pay`. Order-service hanya mengizinkan transisi
> dari PENDING ke PAID; kalau pesanan sudah dibayar, service menolak dengan 409."

**Tunggu status berubah jadi "Dibayar".**

> "Status langsung berubah jadi Dibayar dan tombol bayar hilang."

**Aksi:** klik **Daftar pesanan** → filter **Dibayar**.

> "Sekarang pesanan tadi pindah ke filter Dibayar, totalnya tiga. Dan kalau saya buka filter
> Menunggu pembayaran..."

**Aksi:** klik **Menunggu pembayaran**.

> "...hasilnya kosong, dengan empty state yang jelas. Jadi status pesanan konsisten antara
> daftar, filter, dan detail."

### 5:10 – 6:20 — Arsitektur (tab terminal)

**Aksi:** pindah ke tab terminal, jalankan salah satu perintah di bawah (pilih satu saja).

```powershell
# bukti data pesanan tersimpan di database order-service
docker exec mi-pdsku-order-db-1 sh -c "mysql -uappuser -papppassword orderdb -e 'select id,user_id,status,total_amount from orders order by id desc limit 3;'"
```

> "Ini isi database order-service. Terlihat pesanan terakhir sudah PAID. Struktur order-service
> saya bagi tiga lapis: Controller untuk validasi request, Service untuk aturan bisnis, dan
> Client HTTP untuk memanggil cart-service dan product-service. Pemisahan ini yang membuat
> service tetap bisa diuji dan tidak bergantung pada detail HTTP service lain."

**Kalau masih ada waktu (±20 detik),** sebut tabel endpoint:

> "Endpoint yang dipakai UI ada empat: `POST /orders` untuk checkout, `GET /orders/user/{id}`
> untuk daftar, `GET /orders/{id}` untuk detail, dan `PATCH /orders/{id}/pay` untuk pembayaran."

### 6:20 – 6:50 — Penutup

> "Jadi alur lengkapnya: produk dan ulasan dari dua service, keranjang dari cart-service,
> checkout dan pembayaran ditangani order-service, dan setiap service punya database sendiri.
> Repository lengkapnya ada di GitHub — link sudah saya kumpulkan. Terima kasih, saya siap
> menjawab pertanyaan."

**Berhenti bicara.** Jangan menambah topik baru; sisa waktu untuk tanya jawab.

---

## 3. Kalimat kunci (hafalkan 5 ini saja)

1. "Frontend memanggil tiap service langsung, tanpa API gateway."
2. "Setiap service punya database sendiri — order-service tidak membaca tabel cart."
3. "Checkout menyalin item jadi snapshot, jadi riwayat tidak berubah saat harga berubah."
4. "Filter status dikerjakan server, bukan di browser."
5. "Pembayaran hanya boleh dari PENDING ke PAID; selain itu ditolak 409."

---

## 4. Antisipasi pertanyaan

**"Kenapa tidak pakai API gateway?"**
> "Karena scope UTS-nya order-service dan empat service ini sudah punya domain jelas. Gateway
> akan menambah satu titik kegagalan dan konfigurasi CORS. Kalau nanti jumlah service
> bertambah, gateway jadi langkah berikutnya."

**"Bagaimana kalau cart-service mati saat checkout?"**
> "Order-service membalas 503 dengan pesan yang jelas, bukan error 500. Frontend menampilkan
> pesan itu di halaman keranjang, dan pesanan tidak dibuat setengah jadi karena penyimpanan
> order + item dibungkus satu transaksi database."

**"Apakah stok berkurang setelah checkout?"**
> "Belum. Saat ini order-service hanya memvalidasi stok, belum melakukan reservasi atau
> pengurangan. Pengurangan stok adalah pengembangan berikutnya karena butuh kompensasi kalau
> pembayaran gagal."

**"Kenapa pembayaran tidak memakai payment gateway?"**
> "Pembayaran di sini simulasi status, sesuai scope UTS. Yang diuji adalah transisi status dan
> penolakan pembayaran ganda, bukan integrasi pihak ketiga."

**"Apa bedanya order-service dengan cart-service?"**
> "Cart itu keranjang sementara yang bisa diubah kapan saja. Order adalah catatan final: isinya
> snapshot, harganya dikunci saat checkout, dan statusnya hanya bisa maju."

---

## 5. Rencana cadangan

### A. order-service mati / restart terus

Gejala di log: `Table 'orders' already exists` atau `getaddrinfo for order-db failed`.

```powershell
docker compose build order-service
docker compose up -d --force-recreate order-service
Start-Sleep -Seconds 10
docker compose ps order-service
```

Kalau masih gagal, jalankan demo tanpa checkout: pakai pesanan yang sudah ada di User 1, lalu
lanjut ke bagian filter dan detail. **Jangan** memperbaiki container di depan kelas lebih dari
30 detik — pindah ke rencana B.

### B. Checkout gagal saat demo

Jangan ulangi klik berkali-kali. Tenang, lalu:

1. Buka tab terminal dan tunjukkan endpoint langsung (bagian 6).
2. Kembali ke UI dan buka pesanan yang sudah ada untuk melanjutkan demo pembayaran.

### C. Port 5173 sudah dipakai

Vite diset `strictPort`, jadi akan gagal start kalau port bentrok.

```powershell
$c = Get-NetTCPConnection -State Listen -LocalPort 5173 -ErrorAction SilentlyContinue
if ($c) { Stop-Process -Id $c[0].OwningProcess -Force }
npm run dev
```

### D. Halaman kosong / "Gagal memuat produk"

1. Cek `docker compose ps` — pastikan product-services `Up`.
2. Refresh browser (Ctrl+F5).
3. Kalau tetap gagal, buka DevTools → Network, tunjukkan request yang gagal, lalu jelaskan
   error state yang memang sudah disiapkan UI.

### E. Data latihan mengganggu

Jalankan **Reset data demo** di bagian 0, lalu refresh.

---

## 6. Perintah cadangan (demo endpoint tanpa UI)

Jalankan hanya kalau UI bermasalah.

```powershell
# 1. Lihat isi keranjang User 1
Invoke-RestMethod 'http://localhost:3001/carts/1' | ConvertTo-Json -Depth 5

# 2. Checkout keranjang menjadi pesanan
Invoke-RestMethod -Method Post 'http://localhost:3003/orders' `
  -ContentType 'application/json' -Body '{"user_id":1}' | ConvertTo-Json -Depth 5

# 3. Daftar pesanan User 1 (bisa difilter)
Invoke-RestMethod 'http://localhost:3003/orders/user/1?status=PENDING' | ConvertTo-Json -Depth 5

# 4. Bayar pesanan (ganti 16 dengan id hasil checkout)
Invoke-RestMethod -Method Patch 'http://localhost:3003/orders/16/pay' | ConvertTo-Json -Depth 5
```

Kalau keranjang kosong dan perlu isi cepat:

```powershell
Invoke-RestMethod -Method Post 'http://localhost:3001/carts' `
  -ContentType 'application/json' -Body '{"user_id":1,"product_id":1,"quantity":1}'
```

---

## 7. Setelah presentasi

- Jangan matikan container sampai kelas selesai — dosen/penguji mungkin minta demo ulang.
- Pastikan link repository GitHub sudah dikumpulkan sebelum pukul 21.00 WIB.
- Commit terakhir yang berisi fitur pesanan: `feat(ui): tambah fitur checkout dan halaman pesanan`.
