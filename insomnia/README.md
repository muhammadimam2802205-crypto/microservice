# Koleksi Insomnia — Pengujian JWT

File `mi-pdsku-jwt.json` adalah export Insomnia v4 yang bisa langsung diimpor.

## Import

1. Buka Insomnia.
2. **Application Menu → Import → From File**.
3. Pilih `insomnia/mi-pdsku-jwt.json`.
4. Pilih workspace **mi-pdsku — JWT Demo**, lalu environment **Local**.

## Sebelum mulai

Pastikan stack berjalan:

```powershell
cd D:\mi-pdsku
docker compose ps
curl.exe -s http://localhost:8080/health
```

Gateway harus `Up` dan membalas `200`.

## Isi environment

Buka **Manage Environments → Local**:

| Variabel | Nilai awal | Keterangan |
|---|---|---|
| `base_url` | `http://localhost:8080` | Alamat gateway |
| `token_budi` | kosong | Diisi setelah login |
| `token_admin` | kosong | Diisi setelah login |
| `product_id` | kosong | ID produk sementara dari request admin |

## Alur pengujian

1. Jalankan **Auth → Login Budi**. Respons `200`.
2. Copy nilai `data.token` (tanpa tanda kutip) ke environment `token_budi`.
3. Jalankan **Auth → Login Admin**, copy `data.token` ke `token_admin`.
4. Jalankan request lain sesuai urutan folder.

| Folder | Request | Hasil |
|---|---|---|
| Auth | Login Budi / Login Admin | `200` |
| Auth | Profil Saya | `200` |
| Auth | Token Palsu | `401` |
| Publik | Health / Katalog / Daftar Produk | `200` |
| Cart | Tanpa Token | `401` |
| Cart | Cart Budi | `200` |
| Cart | Cart Siti | `403` |
| Cart | Tambah Item Sendiri | `200` / `201` |
| Cart | Tambah Item Orang Lain | `403` |
| Security | Spoof Header | `403` |
| Admin | Customer Hapus Produk | `403` |
| Admin | Admin Buat Produk | `201` |
| Admin | Admin Hapus Produk | `200` |
| Admin | Rute Tidak Dikenal | `404` |

Untuk **Admin Hapus Produk**, isi `product_id` dengan `data.id` dari respons
**Admin Buat Produk**, supaya produk seed tidak ikut terhapus.

## Catatan

- Token berlaku 15 menit. Jika mulai `401`, login ulang dan perbarui environment.
- Login dibatasi 10 percobaan per menit; `429` berarti perlu menunggu.
- Insomnia tidak terkena CORS, jadi semua request langsung ke gateway.
