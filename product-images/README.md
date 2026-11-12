# product-images

Folder ini adalah **arsip gambar produk yang sudah dinormalisasi**, bukan aset runtime.
Tidak ada service (Docker) yang membaca folder ini saat berjalan.

## Isi folder

| Path | Isi | Ukuran |
|---|---|---|
| `processed/*.jpg` | Gambar **800×800** JPEG kualitas ±85, nama `01-keyboard.jpg` s/d `10-powerbank.jpg` | ±563 KB |

Gambar mentah hasil unduhan **tidak disimpan di repo** karena hanya dipakai sekali saat
menyiapkan gambar. Yang perlu dipertahankan cukup versi `processed/` dan SQL Base64-nya.

## Alur dari gambar ke aplikasi

```
foto sumber (tidak disimpan di repo)
        │  resize + crop 800×800, JPEG q≈85
        ▼
product-images/processed/01-keyboard.jpg
        │  base64 (satu baris)
        ▼
database/product-images.sql               (UPDATE products SET image = '<base64>' ...)
        │  dijalankan otomatis oleh MySQL saat volume product-db masih kosong
        ▼
product-db.products.image                 (MEDIUMTEXT)
        │  GET /products atau /products/{id}
        ▼
Frontend (ecommerce-ui) → data:image/jpeg;base64,...
```

Yang benar-benar dipakai aplikasi hanyalah **`database/product-images.sql`**. Folder
`processed/` disimpan sebagai sumber agar SQL bisa dibuat ulang.

## Kenapa Docker tidak menggandakan gambar

- Build context tiap service hanya folder service-nya sendiri:
  `product-service/`, `cart-service/`, `review-service/`, dan `order-service/`.
  Root `product-images/` tidak pernah masuk ke image mana pun.
- `database/` di-mount ke container MySQL sebagai `/docker-entrypoint-initdb.d`, bukan disalin
  ke image aplikasi.
- `product-images/processed/` disalin ke dalam **database** (kolom Base64), bukan ke image
  service. Jadi tidak ada duplikasi aset di image Docker.
- `product-service/.dockerignore` menjaga build context tetap kecil (tanpa `node_modules/`,
  `.env`, dan file yang tidak dipakai runtime).

## Menggambar ulang `processed/` (opsional)

Contoh dengan ImageMagick:

```bash
magick "foto-sumber.jpg" -resize 800x800^ -gravity center -extent 800x800 -quality 85 "processed/01-keyboard.jpg"
```

Atau dengan Node.js + `sharp`:

```js
const sharp = require('sharp')
await sharp('foto-sumber.jpg')
  .resize(800, 800, { fit: 'cover' })
  .jpeg({ quality: 85 })
  .toFile('processed/01-keyboard.jpg')
```

## Membuat ulang `database/product-images.sql`

Setelah `processed/` berubah, buat ulang SQL Base64-nya (PowerShell):

```powershell
$lines = 1..10 | ForEach-Object {
  $id = $_
  $file = Get-ChildItem "product-images/processed" -Filter ("{0:D2}-*.jpg" -f $id)
  $b64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($file.FullName))
  "UPDATE products SET image = '$b64' WHERE id = $id;"
}
$lines -join "`n" | Set-Content database/product-images.sql -Encoding utf8
```

> SQL hanya dijalankan MySQL saat volume `product-db-data` **baru/kosong**. Jika database
> sudah pernah dibuat, jalankan `docker compose down -v` lalu `docker compose up --build`,
> atau eksekusi `database/product-images.sql` manual di container `product-db`.
