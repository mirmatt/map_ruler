export const UNITS = [
  { id: 'mm', label: 'Millimeters', meters: 0.001 },
  { id: 'cm', label: 'Centimeters', meters: 0.01 },
  { id: 'm', label: 'Meters', meters: 1 },
  { id: 'km', label: 'Kilometers', meters: 1000 },
  { id: 'in', label: 'Inches', meters: 0.0254 },
  { id: 'ft', label: 'Feet', meters: 0.3048 },
  { id: 'yd', label: 'Yards', meters: 0.9144 },
  { id: 'mi', label: 'Miles', meters: 1609.344 },
]

export function unitMeters(id) {
  return UNITS.find((u) => u.id === id)?.meters ?? 1
}

export function formatNumber(value) {
  const abs = Math.abs(value)
  const digits = abs >= 1000 ? 0 : abs >= 100 ? 1 : abs >= 1 ? 2 : abs >= 0.01 ? 3 : 5
  return value.toLocaleString(undefined, { maximumFractionDigits: digits })
}

/** Parses a user-entered decimal, accepting either "," or "." as separator. */
export function parseDecimal(text) {
  const n = parseFloat(String(text).trim().replace(',', '.'))
  return Number.isFinite(n) ? n : NaN
}

/** @param px length in image pixels; @param scale { metersPerPixel } or null */
export function formatLength(px, scale, unit) {
  if (!scale) return `${formatNumber(px)} px`
  return `${formatNumber((px * scale.metersPerPixel) / unitMeters(unit))} ${unit}`
}

/** @param px2 area in squared image pixels */
export function formatArea(px2, scale, unit) {
  if (!scale) return `${formatNumber(px2)} px²`
  const u = unitMeters(unit)
  return `${formatNumber((px2 * scale.metersPerPixel ** 2) / (u * u))} ${unit}²`
}
