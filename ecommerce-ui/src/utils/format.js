const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

export function formatRupiah(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) {
    return '-'
  }
  return rupiah.format(number)
}

export function formatRating(value) {
  const number = Number(value)
  if (!Number.isFinite(number) || number <= 0) {
    return '-'
  }
  return number.toFixed(1).replace('.', ',')
}

export function formatDate(isoDate) {
  if (!isoDate) {
    return '-'
  }

  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) {
    return '-'
  }

  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

export function formatDateTime(isoDate) {
  if (!isoDate) {
    return '-'
  }

  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) {
    return '-'
  }

  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}
