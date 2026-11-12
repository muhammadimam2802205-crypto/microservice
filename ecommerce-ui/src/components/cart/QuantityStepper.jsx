export default function QuantityStepper({
  value,
  onChange,
  min = 1,
  max,
  disabled = false,
  label = 'Jumlah item',
}) {
  const canDecrease = !disabled && value > min
  const canIncrease = !disabled && (typeof max !== 'number' || value < max)

  return (
    <div className="quantity-stepper" role="group" aria-label={label}>
      <button
        type="button"
        className="quantity-stepper__btn"
        onClick={() => onChange(value - 1)}
        disabled={!canDecrease}
        aria-label={`Kurangi ${label.toLowerCase()}`}
      >
        −
      </button>
      <span className="quantity-stepper__value" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className="quantity-stepper__btn"
        onClick={() => onChange(value + 1)}
        disabled={!canIncrease}
        aria-label={`Tambah ${label.toLowerCase()}`}
      >
        +
      </button>
    </div>
  )
}
