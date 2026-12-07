import type { QgOptions } from "./bureau-data"
import { buildQG } from "./scene-qg"
import type { WalkPoint } from "./walker"

export const WALK_STEP = 0.2
export const OLLAMA_EXTRA_DOOR = { from: 12.3, to: 13.3 } as const

export type WalkGrid = { width: number; height: number; blocked: Uint8Array }

/** Build occupancy from the actual scene's bounding boxes, including expanded rooms. */
export const makeWalkGrid = (opts?: QgOptions): WalkGrid => {
  const cols = opts?.extraCols ?? { rech: 0, page: 0, oll: 0 }
  const upper =
    (cols.rech + cols.page) * 2.6 +
    (opts?.extraRooms ?? []).reduce((n, r) => n + 10.2 + r.extraCols * 2.6, 0)
  const width = Math.round((26 + upper + cols.oll * 2.6) / WALK_STEP) + 1
  const height = Math.round(17.6 / WALK_STEP) + 1
  const blocked = new Uint8Array(width * height)
  const scene = buildQG(false, [], undefined, opts)
  const boxes = scene.items.filter((item) => item.bb && item.key >= 0).map((item) => item.bb!)
  const doorX = 20.4 + upper
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const px = x * WALK_STEP,
        py = y * WALK_STEP
      const outside = py > 9.6 && px < 6
      const occupied = boxes.some(([x1, y1, x2, y2]) => {
        const ollWall =
          Math.abs(x1 - (doorX - 0.07)) < 0.001 &&
          Math.abs(x2 - (doorX + 0.07)) < 0.001 &&
          y1 <= OLLAMA_EXTRA_DOOR.from &&
          y2 >= OLLAMA_EXTRA_DOOR.to
        if (ollWall && py > OLLAMA_EXTRA_DOOR.from && py < OLLAMA_EXTRA_DOOR.to) return false
        return px >= x1 - 1e-8 && px <= x2 + 1e-8 && py >= y1 - 1e-8 && py <= y2 + 1e-8
      })
      blocked[y * width + x] = outside || occupied ? 1 : 0
    }
  return { width, height, blocked }
}

export const gridBlocked = (grid: WalkGrid, x: number, y: number): boolean =>
  x < 0 || y < 0 || x >= grid.width || y >= grid.height || grid.blocked[y * grid.width + x] !== 0

export const nearestFree = (grid: WalkGrid, point: WalkPoint): WalkPoint => {
  let best: WalkPoint | undefined
  let distance = Infinity
  for (let y = 0; y < grid.height; y++)
    for (let x = 0; x < grid.width; x++) {
      if (gridBlocked(grid, x, y)) continue
      const d = (x * WALK_STEP - point.x) ** 2 + (y * WALK_STEP - point.y) ** 2
      if (d < distance - 1e-10) {
        distance = d
        best = { x: x * WALK_STEP, y: y * WALK_STEP }
      }
    }
  if (!best) throw new Error("No free walking cell")
  return best
}
