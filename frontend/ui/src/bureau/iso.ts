import type { BureauPlan, Corridor, Slot } from "@novadeck/core/bureau-plan"

export type BureauSpeed = "slow" | "normal" | "fast"

export type IsoPoint = {
  readonly x: number
  readonly y: number
}

export type IsoBoardMetrics = {
  readonly cellSize: number
  readonly roomSize: number
  readonly padding: number
  readonly width: number
  readonly height: number
}

export const defaultCellSize = 96
export const defaultRoomSize = 136
export const defaultBoardPadding = 68

// The rotated board projects as a diamond; reserve space for upright sprites and cliffs.
export const bureauScale = (width: number, height: number, board: IsoBoardMetrics): number => {
  const diagonal = (board.width + board.height + 128) * Math.SQRT1_2
  return Math.max(
    0,
    Math.min(1, (width - 32) / (diagonal + 160), (height - 32) / (diagonal * 0.53 + 200)),
  )
}

export const bureauMetrics = (
  bounds: BureauPlan["bounds"],
  cellSize = defaultCellSize,
  roomSize = defaultRoomSize,
  padding = defaultBoardPadding,
): IsoBoardMetrics => {
  const cols = Math.max(1, bounds.maxX - bounds.minX + 1)
  const rows = Math.max(1, bounds.maxY - bounds.minY + 1)
  return {
    cellSize,
    roomSize,
    padding,
    width: cols * cellSize + padding * 2,
    height: rows * cellSize + padding * 2,
  }
}

export const slotCenter = (
  slot: Slot,
  bounds: BureauPlan["bounds"],
  metrics: IsoBoardMetrics,
): IsoPoint => ({
  x: metrics.padding + (slot.x - bounds.minX + 0.5) * metrics.cellSize,
  y: metrics.padding + (slot.y - bounds.minY + 0.5) * metrics.cellSize,
})

export const slotRect = (
  slot: Slot,
  bounds: BureauPlan["bounds"],
  metrics: IsoBoardMetrics,
): { readonly left: number; readonly top: number; readonly size: number } => {
  const center = slotCenter(slot, bounds, metrics)
  const half = metrics.roomSize / 2
  return {
    left: center.x - half,
    top: center.y - half,
    size: metrics.roomSize,
  }
}

export const corridorLine = (
  corridor: Corridor,
  bounds: BureauPlan["bounds"],
  metrics: IsoBoardMetrics,
): { readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number } => {
  const start = slotCenter(corridor.from, bounds, metrics)
  const end = slotCenter(corridor.to, bounds, metrics)
  return { x1: start.x, y1: start.y, x2: end.x, y2: end.y }
}

export const linkPath = (
  from: Slot,
  to: Slot,
  bounds: BureauPlan["bounds"],
  metrics: IsoBoardMetrics,
): string => {
  const a = slotCenter(from, bounds, metrics)
  const b = slotCenter(to, bounds, metrics)
  return `M ${a.x} ${a.y} L ${b.x} ${a.y} L ${b.x} ${b.y}`
}
