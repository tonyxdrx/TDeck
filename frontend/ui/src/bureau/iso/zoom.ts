import { createElement, isValidElement, type ReactNode } from "react"

import { createIso, wallX, wallY } from "./iso"
import { LABEL, PAGE_BG, THEME } from "./palette"
import { buildQG, DEMO_QG, roomFrames, type QgAgent } from "./scene-qg"

export type ViewBox = [number, number, number, number]
export type RoomFrame = {
  id: string
  name: string
  color: string
  x: number
  y: number
  w: number
  d: number
}

export const easeInOutCubic = (t: number): number =>
  t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2

export const roomViewBox = (
  { x, y, w, d }: RoomFrame,
  agents: readonly QgAgent[] = [],
): ViewBox => {
  const iso = createIso()
  const points = [0, 1.6].flatMap((z) => [
    iso.P(x, y, z),
    iso.P(x + w, y, z),
    iso.P(x, y + d, z),
    iso.P(x + w, y + d, z),
  ])
  const labels = agents
    .filter((a) => a.x >= x && a.x <= x + w && a.y >= y && a.y <= y + d)
    .flatMap((a) => {
      const [px, py] = iso.P(a.x, a.y, a.seat === false ? 0 : 0.38)
      const half = Math.max(
        (a.name.length * 7.4 + 36) / 2,
        a.task ? (a.task.length * 5.9 + 16) / 2 : 0,
      )
      const cy = py - (a.seat === false ? 6 : 0) - 65 + (a.ldy ?? 0)
      return [
        [px - half, cy - (a.task ? 36 : 11)],
        [px + half, cy + 11],
      ]
    })
  const all = [...points, ...labels]
  const left = Math.min(...all.map((p) => p[0]!)) - 30
  const right = Math.max(...all.map((p) => p[0]!)) + 30
  const top = Math.min(...all.map((p) => p[1]!)) - 30
  const bottom = Math.max(...all.map((p) => p[1]!)) + 30
  const width = Math.max((right - left) * 1.16, ((bottom - top) * 1.16 * 1280) / 700)
  const height = (width * 700) / 1280
  return [(left + right - width) / 2, (top + bottom - height) / 2, width, height]
}

export const scaleViewBox = (
  box: ViewBox,
  base: ViewBox,
  factor: number,
  x: number,
  y: number,
): ViewBox => {
  const width = Math.max(base[2] / 3, Math.min(base[2], box[2] / factor))
  const ratio = width / box[2]
  return [x - (x - box[0]) * ratio, y - (y - box[1]) * ratio, width, box[3] * ratio]
}

export const outsideWalls = (room: RoomFrame, dark: boolean): ReactNode => {
  const iso = createIso()
  const color = dark ? THEME.dark.wall : THEME.light.wall
  if (room.y === 0 && (room.id === "rech" || room.id === "page"))
    wallX(iso, room.x, room.x + room.w, room.y, 1.6, color)
  if (room.id === "rech") wallY(iso, room.y, room.y + room.d, room.x, 1.6, color)
  return iso.render()
}

export const zoomRecherche = (dark: boolean) => ({
  render: () => {
    const scene = buildQG(dark).render()
    const children = isValidElement<{ children: ReactNode[] }>(scene) ? scene.props.children : []
    return createElement(
      "svg",
      {
        x: 0,
        y: 0,
        width: 1280,
        height: 700,
        preserveAspectRatio: "xMidYMid meet",
        viewBox: roomViewBox(roomFrames()[0]!, DEMO_QG).join(" "),
        style: { background: dark ? PAGE_BG.dark : LABEL.light.bg },
      },
      outsideWalls(roomFrames()[0]!, dark),
      ...children.filter(
        (child) =>
          isValidElement<{ "data-room"?: string }>(child) && child.props["data-room"] === "rech",
      ),
    )
  },
})
