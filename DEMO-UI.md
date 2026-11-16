# Skrip Demo UI — MIMO E-Commerce (5–7 menit)

Versi ini **khusus antarmuka**. Tidak membahas database, endpoint, atau isi container.
Satu-satunya hal teknis yang disebut adalah React, komponen, token desain, dan responsif.

Pakai file ini kalau penilaiannya "Main App (React UI)" dan penguji lebih banyak melihat
tampilan, alur, serta kualitas antarmuka.

---

## 0. Persiapan 3 menit (sebelum kelas)

- [ ] `docker compose up -d` — semua service jalan.
- [ ] `cd ecommerce-ui` lalu `npm run dev`.
- [ ] Buka `http://localhost:5173`.
- [ ] Pilih **User 1**, pastikan **keranjang kosong** (badge `0`).
- [ ] Browser full screen (F11), zoom **100%**.
- [ ] Tutup notifikasi Windows.
- [ ] Siapkan **DevTools** di tab terpisah, sudah dalam mode device toolbar (Ctrl+Shift+M),
      preset **iPhone 12 Pro (390px)**. Jangan dibuka di depan penguji — buka saat bagian responsif.
- [ ] Siapkan satu tab cadangan berisi `http://localhost:5173/orders/999999` untuk demo error state.

Data demo: User 1 punya 2 pesanan **Dibayar**, keranjang kosong, produk unggulan
**Keyboard Mekanik — Rp750.000, stok 10, rating 4,0 dari 3 ulasan**.

---

## 1. Peta waktu

| Waktu | Bagian | Yang ditonjolkan |
|---|---|---|
| 0:00–0:30 | Pembuka | Tujuan demo: pengalaman pengguna |
| 0:30–1:30 | Beranda | Hierarki visual, kartu produk, grid responsif |
| 1:30–2:40 | Detail produk | Urutan informasi, umpan balik aksi, ulasan |
| 2:40–3:40 | Keranjang | Prioritas tombol, ringkasan sticky, pengatur jumlah |
| 3:40–4:50 | Checkout & detail pesanan | Konfirmasi, badge status, tabel → bertumpuk |
| 4:50–5:40 | Daftar pesanan | Kartu, chip filter, empty state |
| 5:40–6:30 | Responsif & aksesibilitas | 390px, navbar, skip link, focus |
| 6:30–7:00 | Penutup | Tiga kalimat kunci |

Kalau waktu mepet, **potong bagian 5:40** (responsif) dan cukup sebut satu kalimat:
"antarmuka sudah diuji dari 320px sampai 1440px".

---

## 2. Skrip per bagian

Format: **Layar → Aksi → Kalimat → Poin desain** (poin desain hanya dipakai kalau ditanya).

### 0:00 – 0:30 — Pembuka

**Layar:** beranda, sudah termuat penuh. Jangan mulai dari slide.

> "Selamat pagi. Saya **[nama]**, NIM **[NIM]**. Saya akan mendemokan antarmuka Main App
> MIMO, toko elektronik berbasis React. Fokus demo saya adalah **pengalaman pengguna**:
> bagaimana satu alur belanja dirancang dari melihat produk sampai pesanan dibayar, termasuk
> tampilan saat data kosong, saat gagal, dan di layar kecil."

**Poin desain:** sebut kata "pengalaman pengguna" di awal supaya penguji menilai dari sisi itu,
bukan mencari fitur backend.

---

### 0:30 – 1:30 — Beranda

**Aksi:** tunjukkan banner, lalu scroll pelan ke grid produk. Hover satu kartu. Berhenti di kartu
Keyboard Mekanik.

> "Beranda dibagi dua: banner sebagai identitas visual, dan katalog produk. Banner memakai foto
> produk dengan lapisan overlay gelap supaya judul tetap terbaca — teks putih langsung di atas
> foto biasanya kalah oleh bagian foto yang terang."

> "Kartu produk hanya memuat empat informasi: foto, nama, rating, harga, dan stok. Saya batasi
> supaya mata bisa memindai sepuluh produk dengan cepat. Perhatikan stok rendah diberi warna
> berbeda, dan stok habis ditulis 'Stok habis' — bukan angka nol."

> "Grid-nya responsif: lima kolom di desktop, empat di laptop kecil, tiga di tablet, dua di
> ponsel, satu kolom di layar sangat sempit."

**Kalau ditanya "kenapa desainnya polos?":**
> "Justru disengaja. Latar krem dan satu warna aksen membuat foto produk jadi fokus. Warna-warna
> lain hanya dipakai untuk status: kuning untuk menunggu pembayaran, hijau untuk dibayar, merah
> untuk aksi destruktif."

**Jangan lakukan:** klik chip "Semua Produk" — itu label statis, bukan filter.

---

### 1:30 – 2:40 — Detail produk & ulasan

**Aksi:** klik kartu **Keyboard Mekanik**. Diam 1 detik agar halaman termuat.

> "Halaman detail memakai dua kolom: foto besar di kiri, informasi di kanan. Panel informasi
> dibuat **sticky**, jadi saat pengguna membaca ulasan di bawah, nama dan harga produk masih
> terlihat. Di layar di bawah 1024 piksel, dua kolom ini otomatis jadi satu kolom vertikal."

> "Urutan informasinya mengikuti cara orang memutuskan beli: nama, rating, harga, stok,
> deskripsi, baru tombol aksi. Tombol 'Masukkan ke keranjang' adalah satu-satunya tombol utama
> di halaman ini — tidak ada tombol lain yang bersaing."

**Aksi:** klik **Masukkan ke keranjang**. Tunggu notifikasi muncul.

> "Setelah diklik, muncul notifikasi hijau dan badge keranjang berubah dari nol ke satu. Umpan
> balik seperti ini penting: pengguna tidak perlu menebak apakah aksinya berhasil."

**Aksi:** scroll ke bagian ulasan.

> "Ulasan ditampilkan sebagai daftar kartu dengan nama user, tanggal, bintang, dan komentar.
> Rating ditulis sebagai bintang plus angka, misalnya 4,0 dari 3 ulasan, supaya bisa dibaca
> cepat tanpa menghitung bintang. Di sampingnya ada form untuk menulis ulasan baru."

**Kalau ditanya "kenapa ulasan dipisah kolom?":**
> "Di desktop, daftar ulasan dan form berdampingan supaya pengguna bisa membaca dan menulis
> tanpa scroll bolak-balik. Di layar kecil, keduanya menumpuk."

---

### 2:40 – 3:40 — Keranjang

**Aksi:** klik ikon keranjang di kanan atas.

> "Keranjang memakai pola dua kolom: daftar item di kiri, ringkasan di kanan. Ringkasan dibuat
> **sticky**, jadi total dan tombol checkout tetap terlihat walaupun itemnya banyak."

**Aksi:** tunjuk satu baris item, lalu tunjuk tombol plus–minus.

> "Setiap baris memuat foto, nama, pengatur jumlah, subtotal, dan tombol hapus. Jumlah diatur
> dengan tombol plus–minus, bukan kolom ketik, supaya tidak ada kesalahan input."

**Aksi:** tunjuk tiga tombol di ringkasan, urut dari atas.

> "Ada tiga aksi dengan tingkat kepentingan berbeda. 'Buat pesanan' tombol utama berwarna
> terracotta. 'Lanjut belanja' tombol sekunder dengan garis tepi. 'Kosongkan keranjang' aksi
> destruktif berwarna merah. Peringkat visual ini mencegah pengguna tidak sengaja menghapus
> keranjang."

**Poin desain:** hierarki tombol = primary / secondary / destructive. Sebut istilah ini, kedengarannya
teknis tapi tetap UI.

---

### 3:40 – 4:50 — Checkout & detail pesanan

**Aksi:** klik **Buat pesanan**. Diam sampai halaman detail terbuka (±2 detik).

> "Setelah checkout, pengguna tidak ditinggal di keranjang kosong. Aplikasi langsung membuka
> detail pesanan dengan notifikasi 'Pesanan berhasil dibuat' — konfirmasi bahwa pesanan benar
> tercatat. Badge keranjang juga kembali ke nol."

**Aksi:** tunjuk badge status, lalu tabel item, lalu total.

> "Status ditampilkan sebagai badge berwarna, bukan teks biasa: kuning untuk menunggu
> pembayaran, hijau untuk dibayar. Warna yang sama dipakai di seluruh aplikasi, jadi pengguna
> mengenali status tanpa membaca."

> "Detail pesanan memakai tabel: produk, harga, jumlah, subtotal. Di ponsel, tabel ini berubah
> jadi baris bertumpuk dengan label kecil di tiap nilai, supaya tidak perlu scroll ke samping."

> "Total pembayaran adalah satu-satunya angka yang ditebalkan dan diberi warna aksen."

**Aksi:** klik **Bayar sekarang**. Tunggu status berubah.

> "Setelah dibayar, badge berubah jadi hijau 'Dibayar' dan tombol bayar hilang. Artinya
> antarmuka benar-benar mengikuti status pesanan, bukan sekadar menyembunyikan tombol."

---

### 4:50 – 5:40 — Daftar pesanan & filter

**Aksi:** klik **Daftar pesanan**.

> "Halaman pesanan memakai kartu, bukan tabel, karena jumlah item tiap pesanan berbeda-beda.
> Setiap kartu memuat nomor, tanggal, status, daftar item, total, dan dua aksi: lihat detail
> dan bayar."

**Aksi:** klik chip **Menunggu pembayaran** (kosong), lalu **Dibayar** (3 pesanan).

> "Filter dibuat sebagai chip yang selalu terlihat, bukan dropdown, karena pilihannya hanya
> tiga. Satu klik untuk berpindah, dan jumlah hasilnya langsung terlihat di kanan."

> "Kalau filternya kosong, yang muncul bukan halaman kosong tanpa penjelasan, tapi empty state
> dengan judul dan saran tindakan. Ini yang membedakan aplikasi rapi dan aplikasi setengah jadi."

**Aksi (opsional, 5 detik):** kembali ke **Semua**.

---

### 5:40 – 6:30 — Responsif & aksesibilitas

**Aksi:** buka DevTools device toolbar (390px), refresh halaman pesanan atau beranda.

> "Semua halaman sudah diuji dari 320 sampai 1440 piksel. Di 390 piksel, grid jadi dua kolom,
> navbar tetap rapi, dan tabel detail pesanan berubah jadi baris bertumpuk. Di 380 piksel ke
> bawah, menu 'Katalog' disembunyikan supaya navbar tidak meluber — 'Beranda' dan 'Pesanan'
> tetap ada."

**Aksi:** tutup DevTools. Tekan **Tab** dua kali.

> "Untuk aksesibilitas, ada skip link untuk pengguna keyboard, focus ring terlihat jelas, chip
> filter memakai `aria-pressed`, notifikasi memakai `role` status dan alert, dan setiap gambar
> punya teks alternatif. Kalau gambar gagal dimuat, muncul placeholder berisi inisial produk,
> bukan ikon gambar rusak."

**Kalau ditanya "sudah dicoba di HP asli?":**
> "Pengujian dilakukan lewat emulasi ukuran layar di browser dari 320 sampai 1440 piksel. Untuk
> perangkat asli belum, karena aksesnya terbatas."

---

### 6:30 – 7:00 — Penutup

> "Jadi tiga hal yang saya tekankan. Pertama, antarmuka konsisten karena memakai satu set token
> desain: warna, jarak, radius, dan tipografi yang sama di semua halaman. Kedua, setiap aksi
> memberi umpan balik yang jelas. Ketiga, tampilan tetap bisa dipakai di layar kecil. Terima
> kasih, saya siap menjawab pertanyaan."

**Berhenti.** Jangan menambah topik baru.

---

## 3. Kalau masih ada waktu: 3 state yang layak ditunjukkan

Urut dari paling aman.

1. **Skeleton loading** — refresh beranda, tunjukkan kartu abu-abu sebelum data muncul.
   > "Sebelum data siap, yang tampil kerangka kartu, bukan halaman kosong. Jadi pengguna tahu
   > aplikasi sedang memuat."
2. **Empty cart** — setelah checkout, buka keranjang.
   > "Keranjang kosong tetap punya tampilan dan ajakan kembali belanja."
3. **Error state** — buka tab cadangan `/orders/999999`.
   > "Pesanan yang tidak ada tidak menampilkan layar putih, tapi pesan yang jelas plus tombol
   > kembali ke daftar."

Jangan sengaja mematikan container di depan kelas untuk memancing error state. Risiko tidak
sebanding dengan manfaatnya.

---

## 4. Pertanyaan UI yang paling mungkin muncul

**"Kenapa warnanya krem dan terracotta, bukan biru seperti toko online lain?"**
> "Saya ingin terasa seperti katalog elektronik premium, bukan marketplace yang ramai. Krem
> memberi latar hangat, terracotta jadi satu-satunya aksen supaya tombol penting langsung
> terlihat. Warna lain hanya dipakai untuk status."

**"Kenapa kartu produk tidak menampilkan deskripsi?"**
> "Deskripsi panjang membuat kartu tidak seragam dan sulit dipindai. Deskripsi ditampilkan di
> halaman detail, tempat pengguna memang sedang mempertimbangkan produk."

**"Kenapa daftar pesanan pakai kartu, tapi detail pesanan pakai tabel?"**
> "Daftar butuh ringkasan yang cepat dibaca, jadi kartu lebih cocok. Detail butuh perbandingan
> angka per item, jadi tabel lebih tepat. Di ponsel tabel itu berubah jadi baris bertumpuk."

**"Bagaimana kalau datanya kosong atau gagal dimuat?"**
> "Setiap halaman punya tiga keadaan: loading dengan skeleton, kosong dengan empty state dan
> saran tindakan, dan gagal dengan pesan plus tombol 'Coba lagi'. Tidak ada layar putih."

**"Apakah komponennya dipakai ulang?"**
> "Ya. Tombol, kartu, badge status, empty state, error state, skeleton, dan pengatur jumlah
> adalah komponen yang sama di semua halaman. Halaman pesanan yang baru otomatis mengikuti
> gaya yang sudah ada tanpa menulis ulang CSS."

**"Kenapa filter pakai chip, bukan dropdown?"**
> "Pilihannya hanya tiga dan semuanya sering dipakai. Chip membuat semua opsi terlihat dan
> bisa dipilih dengan satu klik, tanpa membuka menu."

**"Apakah sudah ramah aksesibilitas?"**
> "Sudah pada level dasar: skip link, focus ring, label form, `aria-pressed` di filter,
> `role` untuk notifikasi, alt pada gambar, dan struktur heading yang berurutan. Belum sampai
> audit menyeluruh dengan pembaca layar."

---

## 5. Larangan saat demo UI

- Jangan buka terminal, database, atau Postman. Itu mengalihkan penilaian dari antarmuka.
- Jangan menyebut nama tabel atau endpoint panjang. Cukup "datanya diambil dari service".
- Jangan zoom in/out di tengah demo — ukuran teks sudah diatur agar terbaca.
- Jangan scroll terlalu cepat; beri jeda satu detik setiap kali berpindah bagian.
- Jangan mengklik lebih dari satu kali saat tombol sedang memproses.
- Jangan memulai dari slide. Mulai dari aplikasi, slide (kalau ada) di akhir.

---

## 6. Kartu contekan (hafalkan ini saja)

| Halaman | Satu kalimat kunci |
|---|---|
| Beranda | "Empat informasi per kartu supaya cepat dipindai; grid 5-4-3-2-1 kolom." |
| Detail | "Urutan informasi mengikuti keputusan beli; satu tombol utama." |
| Keranjang | "Ringkasan sticky; tiga tombol dengan prioritas berbeda." |
| Detail pesanan | "Status sebagai badge warna; total satu-satunya angka yang ditonjolkan." |
| Daftar pesanan | "Kartu untuk ringkasan, chip untuk filter, empty state untuk hasil kosong." |
| Responsif | "Diuji 320–1440 piksel; tabel jadi bertumpuk di ponsel." |
| Konsistensi | "Satu set token desain dipakai semua halaman." |
