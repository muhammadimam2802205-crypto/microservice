import { useState } from 'react'
import { getInitials, toImageSource } from '../../utils/image'

/**
 * Menampilkan gambar produk dari API. Gambar kosong, gagal dimuat, atau
 * berukuran 1x1 (placeholder data seed) diganti placeholder netral.
 *
 * Status invalid disimpan bersama sumbernya, sehingga otomatis kembali
 * normal ketika prop image berubah tanpa perlu efek reset.
 */
export default function ProductImage({ image, name, eager = false }) {
  const source = toImageSource(image)
  const [invalidSource, setInvalidSource] = useState(null)
  const invalid = !source || invalidSource === source

  if (invalid) {
    return (
      <div
        className="product-image product-image--placeholder"
        role="img"
        aria-label={`Gambar ${name} belum tersedia`}
      >
        <span className="product-image__initials" aria-hidden="true">
          {getInitials(name)}
        </span>
        <span className="product-image__hint" aria-hidden="true">
          Gambar belum tersedia
        </span>
      </div>
    )
  }

  return (
    <div className="product-image">
      <img
        className="product-image__img"
        src={source}
        alt={name}
        loading={eager ? 'eager' : 'lazy'}
        onError={() => setInvalidSource(source)}
        onLoad={(event) => {
          const { naturalWidth, naturalHeight } = event.currentTarget
          if (naturalWidth <= 2 || naturalHeight <= 2) {
            setInvalidSource(source)
          }
        }}
      />
    </div>
  )
}
