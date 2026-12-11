import { canvasWindowSize } from "@novadeck/core/layout/terminal-size"
import type { CanvasLayout } from "@novadeck/core/types"
import type { XYPosition } from "@xyflow/react"

import type { CanvasViewport, TerminalNode } from "./types"

type Size = { readonly width: number; readonly height: number }

export const terminalHeaderHeight = 36
// Apply half the canvas zoom strength to node headers.
export const chromeScaleAt = (zoom: number): number => 1 / Math.sqrt(zoom)
export const windowSize: Size = canvasWindowSize
export const authoredSize = (geometry?: CanvasLayout["geometry"][string]): Size | undefined => {
  const { width, height } = geometry ?? {}
  if (
    width === undefined ||
    !Number.isFinite(width) ||
    width <= 0 ||
    height === undefined ||
    !Number.isFinite(height) ||
    height <= 0
  )
    return undefined
  return { width, height }
}
export const nodeSize = (node: TerminalNode): Size => ({
  width: node.width ?? windowSize.width,
  height: node.height ?? windowSize.height,
})
export const centerOf = (node: TerminalNode): XYPosition => {
  const { width, height } = nodeSize(node)
  return { x: node.position.x + width / 2, y: node.position.y + height / 2 }
}

export const fitOptions = { padding: 0.08, maxZoom: 1 }

// Whether a window at `position` lies wholly on screen, `margin` screen pixels clear of each
// edge.
export const onScreen = (
  position: XYPosition,
  { width, height }: Size,
  viewport: CanvasViewport,
  screen: Size,
  margin = 24,
): boolean => {
  const inset = margin / viewport.zoom
  const left = -viewport.x / viewport.zoom
  const top = -viewport.y / viewport.zoom
  const right = (screen.width - viewport.x) / viewport.zoom
  const bottom = (screen.height - viewport.y) / viewport.zoom
  return (
    position.x >= left + inset &&
    position.y >= top + inset &&
    position.x + width <= right - inset &&
    position.y + height <= bottom - inset
  )
}

// Whether any of a window at `position` shows on screen.
export const inSight = (
  position: XYPosition,
  viewport: CanvasViewport,
  screen: Size,
  size = windowSize,
): boolean =>
  (position.x + size.width) * viewport.zoom + viewport.x > 0 &&
  position.x * viewport.zoom + viewport.x < screen.width &&
  (position.y + size.height) * viewport.zoom + viewport.y > 0 &&
  position.y * viewport.zoom + viewport.y < screen.height
