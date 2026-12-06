# Naskah Demo — Autentikasi & Otorisasi JWT

**Durasi ±7–8 menit.** Cara pakai: baca bagian **Ucapkan**, jalankan bagian **Lakukan**, lalu
tunjukkan **Hasil** ke audiens. Angka status yang penting hanya `401`, `403`, `200`, dan `201`;
angka lain boleh berbeda.

---

## Peta alur

| Waktu | Babak | Pesan utama |
|---|---|---|
| 0:00 | Pembuka | Semua akses lewat satu pintu |
| 0:30 | 1. Satu pintu masuk | Service & database tidak terbuka ke luar |
| 1:15 | 2. Publik vs terlindungi | Katalog bebas, keranjang/pesanan butuh login |
| 2:00 | 3. Login & token | Password hash → JWT berisi identitas |
| 3:15 | 4. 401 vs 403 | Tanpa token ditolak; data orang lain ditolak |
| 4:15 | 5. Anti spoofing | Header identitas dari client dibuang |
| 5:00 | 6. Customer vs admin | Role menentukan aksi yang boleh |
| 6:30 | 7. Sesi berakhir | Token kedaluwarsa → logout |
| 7:00 | Penutup | Empat lapis keamanan |

---

## Checklist 5 menit sebelum tampil

```powershell
cd D:\mi-pdsku
docker compose ps
curl.exe -s http://localhost:8080/health/dependencies
```

- Semua container `Up`; gateway `healthy`; dependency `up`.
- Frontend berjalan di terminal terpisah: `cd ecommerce-ui; npm run dev`.
- Buka `http://localhost:5173` dan pastikan produk tampil.
- Siapkan dua terminal: satu untuk UI, satu untuk perintah demo.
- Tes login `budi` / `rahasia123` sekali, lalu logout lagi.
- Tutup tab lain agar notifikasi tidak mengganggu.

---

## Pembuka (30 detik)

**Ucapkan:**

> "Selamat pagi/siang. Saya akan mendemokan autentikasi dan otorisasi JWT pada aplikasi
> e-commerce microservices ini. Fokus demo bukan hanya halaman login, tetapi memastikan
> hanya user yang berhak yang bisa membuka data dan melakukan aksi tertentu.
>
> Semua request lewat satu pintu, yaitu API Gateway di port 8080. Jadi service di belakangnya
> tidak bisa diakses langsung dari luar."

---

## Babak 1 — Satu pintu masuk (45 detik)

**Ucapkan:**

> "Pertama, saya tunjukkan arsitektur aksesnya. Service produk, cart, review, order, dan
> database tidak membuka port ke komputer kita. Yang terbuka hanya gateway. Ini penting:
> tidak ada jalan pintas untuk melewati pengecekan login."

**Lakukan:**

```powershell
docker compose ps
# Hanya api-gateway yang punya 0.0.0.0:8080

Test-NetConnection localhost -Port 3001 | Select-Object TcpTestSucceeded
```

**Hasil:** `TcpTestSucceeded : False` — cart-service tidak bisa dihubungi langsung.

**Jembatan:**

> "Sekarang kita lihat pengalamannya dari sisi pengguna."

---

## Babak 2 — Publik vs halaman terlindungi (45 detik)

**Ucapkan:**

> "Halaman katalog sengaja dibuka untuk umum. Pengunjung bisa melihat produk tanpa akun.
> Tapi begitu membuka keranjang atau pesanan, aplikasi meminta login. Ini bukan sekadar
> menyembunyikan tombol: request ke API-nya juga akan ditolak gateway."

**Lakukan:**

1. Tunjukkan beranda berisi produk tanpa login.
2. Klik ikon keranjang, atau buka `http://localhost:5173/cart`.
3. Perhatikan URL berubah menjadi `/login`.
4. Buka salah satu detail produk: tetap bisa dibaca, tetapi form review menampilkan tautan
   **Masuk**.

**Hasil:** halaman terlindungi mengarahkan ke login; halaman publik tetap terbuka.

**Jembatan:**

> "Mari kita login sebagai Budi."

---

## Babak 3 — Login dan token (75 detik)

**Ucapkan:**

> "Login ditangani gateway. Password tidak disimpan sebagai teks, tetapi sebagai hash bcrypt.
> Kalau cocok, gateway membuat token JWT yang berisi ID, nama, role, masa berlaku, dan
> tanda tangan digital.
>
> Token ini disimpan browser dan dikirim otomatis pada setiap request sebagai header
> `Authorization: Bearer <token>`."

**Lakukan di UI:**

1. Login `budi` / `rahasia123`.
2. Setelah login, kembali ke halaman yang tadi dituju; header menampilkan **Budi Santoso**.
3. Buka DevTools → **Application → Local Storage** → key `token`.
4. Tunjukkan token terdiri dari tiga bagian yang dipisahkan titik.

**Lakukan di terminal:**

```powershell
$login = Invoke-RestMethod -Method Post -Uri http://localhost:8080/auth/login `
  -ContentType 'application/json' `
  -Body '{"username":"budi","password":"rahasia123"}'

$token = $login.data.token
$login.data.user

Invoke-RestMethod http://localhost:8080/auth/me `
  -Headers @{ Authorization = "Bearer $token" }
```

**Hasil:** user `Budi Santoso`, role `customer`; `/auth/me` mengembalikan profil pemilik token.

**Jembatan:**

> "Sekarang kita uji kalau token tidak ada, atau dipakai untuk membuka data orang lain."

---

## Babak 4 — Tanpa token 401, data orang lain 403 (60 detik)

**Ucapkan:**

> "Tanpa token, gateway menjawab 401. Dengan token Budi, keranjang Budi terbuka. Tapi token
> yang sama tidak bisa membuka keranjang Siti, karena gateway mencocokkan ID di token dengan
> `user_id` pada URL. Hasilnya 403."

**Lakukan:**

```powershell
curl.exe -s -o NUL -w "tanpa token -> %{http_code}\n" `
  http://localhost:8080/carts/1

curl.exe -s -o NUL -w "cart budi  -> %{http_code}\n" `
  -H "Authorization: Bearer $token" `
  http://localhost:8080/carts/1

curl.exe -s -o NUL -w "cart siti  -> %{http_code}\n" `
  -H "Authorization: Bearer $token" `
  http://localhost:8080/carts/2
```

Tunjukkan juga pesan penolakannya:

```powershell
curl.exe -s -w "\n" -H "Authorization: Bearer $token" http://localhost:8080/carts/2
```

**Hasil:** `401`, `200`, `403`.
Pesan: `{"message":"Kamu tidak boleh mengakses data milik user lain"}`.

**Jembatan:**

> "Pertanyaan berikutnya: bisakah identitas dipalsukan lewat header?"

---

## Babak 5 — Identitas tidak bisa dipalsukan (45 detik)

**Ucapkan:**

> "Gateway membuang header identitas yang dikirim client, lalu mengisi ulang dari token yang
> sudah diverifikasi. Jadi walaupun saya mengirim `X-User-Id: 2` dan role admin, gateway tetap
> memakai identitas asli dari token."

**Lakukan:**

```powershell
curl.exe -s -o NUL -w "header palsu -> %{http_code}\n" `
  -H "Authorization: Bearer $token" `
  -H "X-User-Id: 2" `
  -H "X-User-Role: admin" `
  http://localhost:8080/carts/2
```

**Hasil:** tetap **403**, bukan 200.

**Jembatan:**

> "Selain pemilik data, ada juga role admin."

---

## Babak 6 — Customer vs admin (90 detik)

**Ucapkan:**

> "Ada dua level akses: customer dan admin. Customer hanya boleh mengakses datanya sendiri.
> Admin boleh mengelola produk. Gateway memeriksa role di token, bukan role yang dikirim
> client."

**Lakukan di UI:**

1. Klik **Keluar**, lalu login `admin` / `rahasia123`.
2. Tunjukkan badge **admin** di header.
3. Buka detail produk: tombol **Hapus produk** muncul. Tombol ini tidak ada untuk customer.

**Lakukan di terminal:**

```powershell
# Customer mencoba menghapus produk: ditolak
curl.exe -s -o NUL -w "customer hapus -> %{http_code}\n" -X DELETE `
  -H "Authorization: Bearer $token" `
  http://localhost:8080/products/1
# 403

# Admin: buat produk sementara lalu hapus (data seed tetap aman)
$admin = (Invoke-RestMethod -Method Post -Uri http://localhost:8080/auth/login `
  -ContentType 'application/json' `
  -Body '{"username":"admin","password":"rahasia123"}').data.token

$body = @{
  name        = 'Produk Demo'
  description = 'Dibuat saat demo'
  price       = 1000
  stock       = 1
  image       = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2n0sAAAAASUVORK5CYII='
} | ConvertTo-Json

$created = Invoke-RestMethod -Method Post -Uri http://localhost:8080/products `
  -Headers @{ Authorization = "Bearer $admin" } `
  -ContentType 'application/json' `
  -Body $body
# 201

curl.exe -s -o NUL -w "admin hapus    -> %{http_code}\n" -X DELETE `
  -H "Authorization: Bearer $admin" `
  http://localhost:8080/products/$($created.data.id)
# 200
```

**Hasil:** customer **403**, admin **201** saat membuat dan **200** saat menghapus.

**Jembatan:**

> "Terakhir, soal masa berlaku sesi."

---

## Babak 7 — Sesi berakhir (30 detik)

**Ucapkan:**

> "Token punya masa berlaku. Kalau token salah atau kedaluwarsa, gateway menjawab 401.
> UI menanggapinya dengan menghapus sesi dan meminta login ulang, jadi user tidak terjebak
> dengan sesi yang sudah mati."

**Lakukan:**

```powershell
curl.exe -s -o NUL -w "token palsu -> %{http_code}\n" `
  -H "Authorization: Bearer token.palsu.ini" `
  http://localhost:8080/auth/me
```

**Hasil:** **401**. (Di UI, 401 otomatis logout dan menampilkan pesan di halaman login.)

---

## Penutup (30 detik)

**Ucapkan:**

> "Jadi ada empat lapis. Pertama, login menghasilkan token. Kedua, gateway memverifikasi
> token. Ketiga, aturan akses menentukan siapa boleh melakukan apa. Keempat, identitas yang
> sudah terverifikasi diteruskan ke service. Port service ditutup supaya tidak ada jalan
> pintas.
>
> Implementasinya ada di `gateway/auth.js` untuk login dan verifikasi, `gateway/policy.js`
> untuk aturan akses, `gateway/index.js` untuk forward identitas, `AuthProvider` dan
> `RequireAuth` di frontend, serta `docker-compose.yml` untuk port dan secret. Terima kasih."

---

## Antisipasi pertanyaan

| Pertanyaan | Jawaban singkat |
|---|---|
| Kenapa 401, bukan 403? | 401 = belum/tidak punya token sah. 403 = sudah login, tetapi tidak berhak atas data/aksi itu. |
| Token disimpan di mana? | Demo ini di `localStorage` agar mudah diamati. Untuk produksi, gunakan `httpOnly` cookie dan refresh token. |
| Kalau token dicuri? | Masa berlaku pendek (default 15 menit), login dibatasi 10 percobaan/menit, dan produksi wajib HTTPS. |
| Apakah service ikut memeriksa? | Saat ini gateway yang menegakkan aturan. Pengecekan kepemilikan baris di dalam service masih limitasi (BOLA) dan jadi pengembangan berikutnya. |
| Kenapa port service ditutup? | Supaya `X-User-Id`/`X-User-Role` tidak bisa dipalsukan dengan memanggil service langsung. |
| Bisa demo tanpa UI? | Bisa. Semua bukti 401/403/200 cukup lewat `curl` ke gateway. |

---

## Kalau demo gagal

| Gejala | Tindakan cepat |
|---|---|
| UI: "Tidak dapat menghubungi layanan" | `docker compose ps`; pastikan gateway `Up`, lalu refresh. |
| Compose berhenti: `JWT_SECRET belum diisi` | Isi `JWT_SECRET` di `.env` root, lalu `docker compose up -d`. |
| Login balas 429 | Rate limit 10/menit; tunggu satu menit. |
| `$token` kosong | Jalankan ulang blok login di terminal yang sama. |
| Gateway 503 | Service belum siap: `docker compose logs --tail 20 <service>`. |
| Data ingin bersih | `docker compose down -v` lalu `docker compose up --build -d`. |

---

## Kalimat cadangan saat menunggu

> "Sambil menunggu, perlu saya jelaskan bahwa token ini ditandatangani gateway dengan HS256.
> Service di belakang tidak perlu memverifikasi tanda tangan; mereka hanya menerima identitas
> yang sudah dijamin gateway lewat header internal."
