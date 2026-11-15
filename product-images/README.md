# product-images

Folder ini adalah **arsip gambar produk yang sudah dinormalisasi**, bukan aset runtime.
Tidak ada service (Docker) yang membaca folder ini saat berjalan.

## Isi folder

| Path | Isi | Ukuran |
|---|---|---|
| `processed/*.jpg` | Gambar **800×800 full color** JPEG kualitas ±85–88, nama `01-keyboard.jpg` s/d `10-powerbank.jpg` | ±20–75 KB |

Gambar mentah hasil unduhan **tidak disimpan di repo** karena hanya dipakai sekali saat
menyiapkan gambar. Yang perlu dipertahankan cukup versi `processed/` dan SQL Base64-nya.

## Alur dari gambar ke aplikasi

```
foto sumber (tidak disimpan di repo)
        │  resize/contain 800×800 di kanvas putih, JPEG q≈85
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

## Sumber gambar

Semua gambar memakai **foto berwarna asli** (tanpa grayscale, sepia, atau desaturasi),
lalu dinormalisasi ke kanvas 800×800 berlatar putih agar konsisten seperti foto produk studio.
Foto yang latar studionya tidak pure white diangkat white point-nya ke putih. Beberapa foto
produk dipotong dari latar aslinya (cutout) lalu ditempatkan pada kanvas putih dengan margin.
Kredit foto:

| File | Sumber | Lisensi |
|---|---|---|
| `01-keyboard.jpg` | [Unsplash — photo-1618384887929-16ec33fab9ef](https://unsplash.com/photos/1618384887929-16ec33fab9ef) | Unsplash License |
| `02-mouse.jpg` | [Unsplash — photo-1527864550417-7fd91fc51a46](https://unsplash.com/photos/1527864550417-7fd91fc51a46) | Unsplash License |
| `03-headset.jpg` | [Wikimedia Commons — PS4 Headset](https://commons.wikimedia.org/wiki/File:PS4-Headset.jpg), oleh Hama GmbH & Co KG | CC BY-SA 4.0 |
| `04-monitor.jpg` | [Wikimedia Commons — Dell Computer Monitor](https://commons.wikimedia.org/wiki/File:Dell_Computer_Monitor.png), oleh IT Photography | CC BY-SA 4.0 |
| `05-laptop.jpg` | [Wikimedia Commons — HP Victus 15 gaming laptop side view](https://commons.wikimedia.org/wiki/File:HP_Victus_15_gaming_laptop_side_view.jpg), oleh Laziz940 | CC0 |
| `06-smartphone.jpg` | [Wikimedia Commons — Google Pixel 8 Rose rear](https://commons.wikimedia.org/wiki/File:Google_Pixel_8_Rose_rear.jpg), oleh IXTA9839 | CC BY-SA 4.0 |
| `07-tablet.jpg` | [Wikimedia Commons — Samsung Galaxy Tab S9](https://commons.wikimedia.org/wiki/File:Samsung_Galaxy_Tab_S9.png), oleh AnVuong1222004 (11) | CC BY-SA 4.0 |
| `08-smartwatch.jpg` | [Pexels — Smartwatch on White Background](https://www.pexels.com/photo/close-up-of-an-apple-watch-on-white-background-14691505/), oleh Douglas Mendes | Pexels License |
| `09-speaker.jpg` | [Wikimedia Commons — Beats Pill Portable Bluetooth Speaker](https://commons.wikimedia.org/wiki/File:Beats_By_Dr._Dre_Pill_Portable_Bluetooth_Speaker_Black_N2.jpg), oleh Beats | CC0 |
| `10-powerbank.jpg` | [Wikimedia Commons — 2023 Powerbank Anker Powercore 5000mAh](https://commons.wikimedia.org/wiki/File:2023_Powerbank_Anker_Powercore_5000mAh.jpg), oleh Jacek Halicki | CC BY-SA 4.0 |

Aset visual UI (bukan data produk) berada di `ecommerce-ui/public/`:

| File | Sumber | Lisensi |
|---|---|---|
| `hero-shop.jpg` | [Pexels — Close up of Technological Devices](https://www.pexels.com/photo/close-up-of-technological-devices-5948349/), oleh I'm Zion | Pexels License |

## Menggambar ulang `processed/` (opsional)

Contoh dengan ImageMagick (foto non-persegi: muat penuh di kanvas putih):

```bash
magick "foto-sumber.jpg" -resize 800x800 -background white -gravity center -extent 800x800 -quality 85 "processed/06-smartphone.jpg"
```

Untuk foto yang sudah persegi dan ingin memenuhi frame:

```bash
magick "foto-sumber.jpg" -resize 800x800^ -gravity center -extent 800x800 -quality 85 "processed/01-keyboard.jpg"
```

Atau dengan Node.js + `sharp`:

```js
const sharp = require('sharp')
await sharp('foto-sumber.jpg')
  .resize(800, 800, { fit: 'contain', background: '#ffffff' })
  .jpeg({ quality: 85 })
  .toFile('processed/06-smartphone.jpg')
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
