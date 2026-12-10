export function dist(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

export function polylineLength(points) {
  let total = 0
  for (let i = 1; i < points.length; i++) total += dist(points[i - 1], points[i])
  return total
}

export function polygonPerimeter(points) {
  if (points.length < 2) return 0
  return polylineLength(points) + dist(points[points.length - 1], points[0])
}

/** Shoelace formula. Returns absolute area in squared pixel units. */
export function polygonArea(points) {
  if (points.length < 3) return 0
  let sum = 0
  for (let i = 0; i < points.length; i++) {
    const p = points[i]
    const q = points[(i + 1) % points.length]
    sum += p.x * q.y - q.x * p.y
  }
  return Math.abs(sum) / 2
}

export function centroid(points) {
  const n = points.length
  const mean = {
    x: points.reduce((s, p) => s + p.x, 0) / n,
    y: points.reduce((s, p) => s + p.y, 0) / n,
  }
  if (n < 3) return mean
  let a = 0
  let cx = 0
  let cy = 0
  for (let i = 0; i < n; i++) {
    const p = points[i]
    const q = points[(i + 1) % n]
    const c = p.x * q.y - q.x * p.y
    a += c
    cx += (p.x + q.x) * c
    cy += (p.y + q.y) * c
  }
  if (Math.abs(a) < 1e-9) return mean
  a *= 0.5
  return { x: cx / (6 * a), y: cy / (6 * a) }
}
