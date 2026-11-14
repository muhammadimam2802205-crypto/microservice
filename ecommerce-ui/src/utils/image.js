/**
 * Mengubah Base64 mentah dari API menjadi data URI yang bisa dipakai <img>.
 * Data seed memakai PNG 1x1 tanpa prefix, sehingga prefix perlu ditambahkan.
 */
export function toImageSource(image) {
  if (typeof image !== 'string' || image.trim() === '') {
    return null
  }

  const value = image.trim()

  if (value.startsWith('data:image/')) {
    return value
  }

  // Deteksi MIME dari signature Base64 lebih dulu. Base64 JPEG diawali "/9j/",
  // sehingga harus dicek sebelum aturan path relatif yang juga diawali "/".
  if (value.startsWith('/9j/')) {
    return `data:image/jpeg;base64,${value}`
  }
  if (value.startsWith('iVBOR')) {
    return `data:image/png;base64,${value}`
  }
  if (value.startsWith('R0lGOD')) {
    return `data:image/gif;base64,${value}`
  }
  if (value.startsWith('UklGR')) {
    return `data:image/webp;base64,${value}`
  }

  if (value.startsWith('http://') || value.startsWith('https://') || value.startsWith('/')) {
    return value
  }

  return `data:image/png;base64,${value}`
}

export function getInitials(name) {
  if (typeof name !== 'string') {
    return '?'
  }

  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) {
    return '?'
  }

  return words
    .slice(0, 2)
    .map((word) => {
      const cleaned = word.replace(/^[^A-Za-z0-9]+/, '')
      return (cleaned[0] ?? word[0]).toUpperCase()
    })
    .join('')
}

