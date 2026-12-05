import type { Cell, WorldLayout } from "./layout"

const key = (cell: Cell): string => `${cell.x},${cell.z}`

const open = (layout: WorldLayout, cell: Cell): boolean =>
  cell.x >= 0 &&
  cell.z >= 0 &&
  cell.x < layout.width &&
  cell.z < layout.depth &&
  !layout.blocked.has(key(cell))

// A* over the grid, four neighbours, Manhattan heuristic: the shortest walk that
// stops on no blocked cell. An empty array means no walkable route.
export const findPath = (layout: WorldLayout, from: Cell, to: Cell): readonly Cell[] => {
  if (!open(layout, from) || !open(layout, to)) return []
  const remaining = new Map<string, number>([[key(from), 0]])
  const trail = new Map<string, Cell>()
  const frontier: Cell[] = [from]
  const score = (cell: Cell): number =>
    (remaining.get(key(cell)) ?? Infinity) + Math.abs(cell.x - to.x) + Math.abs(cell.z - to.z)
  while (frontier.length) {
    frontier.sort((left, right) => score(left) - score(right))
    const cell = frontier.shift()!
    const at = key(cell)
    const cost = remaining.get(at)!
    if (at === key(to)) {
      const path: Cell[] = [cell]
      for (let step = at; trail.has(step); step = key(trail.get(step)!)) path.push(trail.get(step)!)
      return path.toReversed()
    }
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const next = { x: cell.x + dx, z: cell.z + dz }
      const nextKey = key(next)
      const via = cost + 1
      if (!open(layout, next) || via >= (remaining.get(nextKey) ?? Infinity)) continue
      remaining.set(nextKey, via)
      trail.set(nextKey, cell)
      if (!frontier.some((queued) => key(queued) === nextKey)) frontier.push(next)
    }
  }
  return []
}
