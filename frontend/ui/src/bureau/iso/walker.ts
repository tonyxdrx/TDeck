export type WalkPoint = { x: number; y: number }

export type WalkFrame = WalkPoint & {
  done: boolean
  bounce: number
  mirror: boolean
  key: number
}

/** Position on a polyline after elapsed seconds; final seat slide lasts 0.3 seconds. */
export const walkFrame = (
  path: readonly WalkPoint[],
  elapsed: number,
  seat?: WalkPoint,
): WalkFrame => {
  if (path.length === 0) throw new Error("A walking path must contain a point")
  let remaining = Math.max(0, elapsed) * 1.6
  let point = path[0]!
  let mirror = false
  let walkingTime = 0
  for (let i = 1; i < path.length; i++) {
    const next = path[i]!
    const dx = next.x - point.x
    const dy = next.y - point.y
    const length = Math.hypot(dx, dy)
    if (length === 0) continue
    mirror = dx - dy < 0
    if (remaining < length) {
      const ratio = remaining / length
      const x = point.x + dx * ratio
      const y = point.y + dy * ratio
      return {
        x,
        y,
        done: false,
        bounce: 2 * Math.abs(Math.sin((Math.PI * elapsed) / 0.35)),
        mirror,
        key: x + y - 0.05,
      }
    }
    remaining -= length
    walkingTime += length / 1.6
    point = next
  }
  if (seat && elapsed < walkingTime + 0.3) {
    const ratio = Math.max(0, (elapsed - walkingTime) / 0.3)
    const x = point.x + (seat.x - point.x) * ratio
    const y = point.y + (seat.y - point.y) * ratio
    return { x, y, done: false, bounce: 0, mirror, key: x + y - 0.05 }
  }
  const end = seat ?? point
  return { ...end, done: true, bounce: 0, mirror, key: end.x + end.y - 0.05 }
}
