import { gridBlocked, nearestFree, WALK_STEP, type WalkGrid } from "./walk-grid"
import type { WalkPoint } from "./walker"

export const seatApproach = (seat: WalkPoint): WalkPoint => ({ x: seat.x, y: seat.y - 0.75 })

/** Eight-direction A*, with no diagonal corner cutting. */
export const findWalkPath = (
  grid: WalkGrid,
  start: WalkPoint,
  destination: WalkPoint,
): WalkPoint[] | null => {
  const from = nearestFree(grid, start),
    to = nearestFree(grid, destination)
  const sx = Math.round(from.x / WALK_STEP),
    sy = Math.round(from.y / WALK_STEP)
  const tx = Math.round(to.x / WALK_STEP),
    ty = Math.round(to.y / WALK_STEP)
  const source = sy * grid.width + sx,
    target = ty * grid.width + tx
  const scores = new Float64Array(grid.width * grid.height).fill(Infinity)
  const parent = new Int32Array(scores.length).fill(-1)
  const closed = new Uint8Array(scores.length)
  const queue: { id: number; score: number }[] = [{ id: source, score: 0 }]
  scores[source] = 0
  while (queue.length) {
    let best = 0
    for (let i = 1; i < queue.length; i++) if (queue[i]!.score < queue[best]!.score) best = i
    const current = queue.splice(best, 1)[0]!.id
    if (closed[current]) continue
    if (current === target) {
      const path: WalkPoint[] = []
      for (let id = target; id !== -1; id = parent[id]!)
        path.push({ x: (id % grid.width) * WALK_STEP, y: Math.floor(id / grid.width) * WALK_STEP })
      path.reverse()
      return path.filter((p, i) => {
        if (i === 0 || i === path.length - 1) return true
        const a = path[i - 1]!,
          b = path[i + 1]!
        return Math.abs((p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x)) > 1e-8
      })
    }
    closed[current] = 1
    const x = current % grid.width,
      y = Math.floor(current / grid.width)
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || gridBlocked(grid, x + dx, y + dy)) continue
        if (dx && dy && (gridBlocked(grid, x + dx, y) || gridBlocked(grid, x, y + dy))) continue
        const id = (y + dy) * grid.width + x + dx
        const score = scores[current]! + (dx && dy ? Math.SQRT2 : 1)
        if (score >= scores[id]!) continue
        scores[id] = score
        parent[id] = current
        queue.push({ id, score: score + Math.hypot(tx - x - dx, ty - y - dy) })
      }
  }
  return null
}
