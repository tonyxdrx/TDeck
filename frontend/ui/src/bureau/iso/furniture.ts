import { Fragment, createElement } from "react"

import { B, type Iso, shade, wallX, wallY } from "./iso"
import { DECOR, ROOM, STATE, THEME } from "./palette"

export type RoomOptions = {
  frontDoors?: readonly [number, number][]
  rightDoors?: readonly [number, number][]
  back?: boolean
  left?: boolean
  front?: boolean
  right?: boolean
  hb?: number
  hf?: number
  glass?: boolean
}

type FlowerPoint = readonly [x: number, y: number, color: string]

export const FLOWER_CLUSTERS: Record<string, readonly FlowerPoint[]> = {
  "0.6,10.6": [
    [303.4, 254.6, ROOM.rech.wall],
    [316.5, 242.9, DECOR.flowerRed],
    [308.6, 247.2, DECOR.flowerRed],
    [306.7, 250.6, DECOR.flowerYellow],
    [321.4, 268.2, DECOR.flowerPink],
    [301.6, 271.9, DECOR.flowerRed],
    [302.9, 241.7, THEME.light.wall],
    [332.6, 251.7, ROOM.rech.wall],
    [304.0, 263.4, DECOR.flowerYellow],
    [324.2, 260.4, ROOM.rech.wall],
    [324.9, 260.2, ROOM.rech.wall],
    [321.2, 251.6, THEME.light.wall],
    [317.6, 244.9, DECOR.flowerPink],
    [309.6, 269.6, THEME.light.wall],
  ],
  "3.8,15.6": [
    [254.3, 365.7, ROOM.rech.wall],
    [265.5, 355.7, THEME.light.wall],
    [261.2, 352.5, DECOR.flowerPink],
    [296.3, 354.0, DECOR.flowerYellow],
    [289.1, 362.2, DECOR.flowerYellow],
    [246.3, 356.1, DECOR.flowerYellow],
    [257.8, 342.1, DECOR.flowerYellow],
    [268.3, 343.8, THEME.light.wall],
    [261.5, 367.9, THEME.light.wall],
    [252.4, 368.3, DECOR.flowerPink],
    [271.7, 346.1, THEME.light.wall],
    [263.8, 353.2, DECOR.flowerYellow],
  ],
}

const splitSegments = (
  start: number,
  end: number,
  doors?: readonly [number, number][],
): [number, number][] => {
  let segs: [number, number][] = [[start, end]]
  for (const [a, b] of doors ?? []) {
    segs = segs.flatMap(([s0, s1]) =>
      s0 < a && a < b && b < s1
        ? [
            [s0, a],
            [b, s1],
          ]
        : [[s0, s1]],
    )
  }
  return segs
}

export const room = (
  s: Iso,
  x: number,
  y: number,
  w: number,
  d: number,
  floorColor: string,
  wallc: string,
  opts?: RoomOptions,
): void => {
  const back = opts?.back ?? true
  const left = opts?.left ?? true
  const front = opts?.front ?? true
  const right = opts?.right ?? true
  const hb = opts?.hb ?? 1.15
  const hf = opts?.hf ?? 0.42
  const glass = opts?.glass ?? false

  s.floor(x, y, w, d, floorColor, DECOR.floorStroke)
  if (back) wallX(s, x, x + w, y, hb, wallc, glass)
  if (left) wallY(s, y, y + d, x, hb, wallc, glass)
  if (front) {
    for (const [a, b] of splitSegments(x, x + w, opts?.frontDoors)) {
      wallX(s, a, b, y + d, hf, wallc, glass)
    }
  }
  if (right) {
    for (const [a, b] of splitSegments(y, y + d, opts?.rightDoors)) {
      wallY(s, a, b, x + w, hf, wallc, glass)
    }
  }
}

export const wframe = (
  s: Iso,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  z: number,
  h: number,
  c: string,
  inner?: string,
): void => {
  s.add(
    -9,
    s.poly(
      [
        [x0, y0, z],
        [x1, y1, z],
        [x1, y1, z + h],
        [x0, y0, z + h],
      ],
      c,
      DECOR.frameStroke,
      undefined,
      1.2,
    ),
  )
  if (inner) {
    s.add(
      -8.9,
      s.poly(
        [
          [x0 + (x1 - x0) * 0.1, y0 + (y1 - y0) * 0.1, z + 0.1],
          [x0 + (x1 - x0) * 0.55, y0 + (y1 - y0) * 0.55, z + 0.1],
          [x0 + (x1 - x0) * 0.55, y0 + (y1 - y0) * 0.55, z + h * 0.6],
          [x0 + (x1 - x0) * 0.1, y0 + (y1 - y0) * 0.1, z + h * 0.6],
        ],
        inner,
      ),
    )
  }
}

const foliageTiming = (x: number, y: number) => ({
  animationDuration: `${(4.4 + (Math.abs(Math.round(x * 7 + y * 11)) % 7) * 0.25).toFixed(2)}s`,
  animationDelay: `${-((Math.abs(Math.round(x * 13 + y * 29)) % 17) * 0.37).toFixed(2)}s`,
})

export const tree = (s: Iso, x: number, y: number, sz: number, _dark = false): void => {
  B(s, x - 0.12, y - 0.12, 0, 0.24, 0.24, 0.9 * sz, DECOR.trunk)
  const [cx, cy] = s.P(x, y, 0.9 * sz + 0.5 * sz)
  const r = 22 * sz
  const g = createElement(
    "g",
    {
      className: "decor-foliage",
      style: foliageTiming(x, y),
    },
    createElement("circle", { cx, cy, r, fill: DECOR.treeMid }),
    createElement("circle", {
      cx: cx - 8 * sz,
      cy: cy - 7 * sz,
      r: r * 0.6,
      fill: DECOR.treeLight,
    }),
    createElement("circle", {
      cx: cx + 9 * sz,
      cy: cy + 3 * sz,
      r: r * 0.55,
      fill: DECOR.treeDark,
    }),
  )
  s.add(x + y + 0.4, g, [x - 0.3, y - 0.3, x + 0.3, y + 0.3])
}

export const flowers = (s: Iso, x: number, y: number): void => {
  const cluster = FLOWER_CLUSTERS[`${x},${y}`]
  if (!cluster) return
  for (let idx = 0; idx < cluster.length; idx++) {
    const [px, py, c] = cluster[idx]!
    s.base.push(
      createElement("circle", {
        cx: px,
        cy: py,
        r: 2.4,
        fill: c,
        className: "decor-flower",
        style: { animationDelay: `${-((idx % 5) * 0.55).toFixed(2)}s` },
      }),
    )
  }
}

export const plant = (s: Iso, x: number, y: number, sz = 1.0, dark = false): void => {
  B(
    s,
    x - 0.18 * sz,
    y - 0.18 * sz,
    0,
    0.36 * sz,
    0.36 * sz,
    0.35 * sz,
    dark ? DECOR.potDark : DECOR.potLight,
  )
  const [cx, cy] = s.P(x, y, 0.35 * sz + 0.45 * sz)
  const r = 11 * sz
  const g = createElement(
    "g",
    {
      className: "decor-foliage",
      style: foliageTiming(x, y),
    },
    createElement("circle", { cx, cy, r, fill: DECOR.plantMid }),
    createElement("circle", {
      cx: cx - 5 * sz,
      cy: cy - 4 * sz,
      r: r * 0.6,
      fill: DECOR.plantLight,
    }),
    createElement("circle", {
      cx: cx + 5 * sz,
      cy: cy + 1 * sz,
      r: r * 0.5,
      fill: DECOR.plantDark,
    }),
  )
  s.add(x + y + 0.3, g, [x - 0.18 * sz, y - 0.18 * sz, x + 0.18 * sz, y + 0.18 * sz])
}

const SCREEN_CODE_LINES: readonly [x0: number, x1: number, z: number][] = [
  [0.08, 0.42, 0.54],
  [0.12, 0.48, 0.61],
  [0.08, 0.36, 0.68],
]

export const desk = (
  s: Iso,
  x: number,
  y: number,
  dark = false,
  screen: string = STATE.travaille.color,
  wide = 1.3,
  wood?: string,
): void => {
  const c = wood ?? (dark ? DECOR.deskWoodDark : DECOR.deskWoodLight)
  B(s, x, y + 0.32, 0, wide, 0.62, 0.42, c)
  const lx = x + wide / 2 - 0.3
  B(s, lx, y + 0.48, 0.42, 0.6, 0.38, 0.03, dark ? STATE.repos.color : DECOR.laptopBaseLight)
  s.box(
    lx,
    y + 0.46,
    0.42,
    0.6,
    0.05,
    0.34,
    shade(DECOR.laptopLid, 1.1),
    DECOR.laptopLid,
    DECOR.laptopLidRight,
    x + wide + y + 0.94 + 0.01,
  )
  const p1 = s.P(lx + 0.05, y + 0.51, 0.75)
  const p2 = s.P(lx + 0.55, y + 0.51, 0.75)
  const screenLine = createElement("path", {
    d: `M${p1[0]} ${p1[1]}L${p2[0]} ${p2[1]}`,
    stroke: screen,
    strokeWidth: 2.5,
    strokeLinecap: "round",
    className: dark ? "decor-screen-glow" : undefined,
    style: dark ? { animationDelay: `${-(((x + y) % 4) * 0.6).toFixed(2)}s` } : undefined,
  })
  const isLit = screen !== DECOR.laptopBaseLight
  const screenSvg = isLit
    ? createElement(
        Fragment,
        null,
        screenLine,
        ...SCREEN_CODE_LINES.map(([dx0, dx1, z0], idx) => {
          const c1 = s.P(lx + dx0, y + 0.51, z0)
          const c2 = s.P(lx + dx1, y + 0.51, z0)
          return createElement("path", {
            d: `M${c1[0]} ${c1[1]}L${c2[0]} ${c2[1]}`,
            stroke: screen,
            strokeWidth: 1.1,
            strokeLinecap: "round",
            opacity: 0,
            className: "decor-screen-code",
            style: { animationDelay: `${-(idx * 0.8 + ((x + y) % 3) * 0.35).toFixed(2)}s` },
          })
        }),
      )
    : screenLine
  s.add(x + wide + y + 0.96, screenSvg, [lx, y + 0.46, lx + 0.6, y + 0.51])
}

export const chair = (
  s: Iso,
  x: number,
  y: number,
  _dark = false,
  c: string = DECOR.chairDefault,
): void => {
  const k = x + y - 0.3
  if (c === DECOR.chairEmpty) {
    const delay = `${-((Math.abs(Math.round(x * 3 + y * 5)) % 7) * 0.8).toFixed(2)}s`
    s.add(
      k,
      createElement(
        "g",
        { className: "decor-chair-empty", style: { animationDelay: delay } },
        s.boxSvg(
          x - 0.25,
          y - 0.3,
          0,
          0.5,
          0.5,
          0.3,
          shade(c, 1.12),
          shade(c, 0.86),
          shade(c, 0.72),
        ),
        s.boxSvg(
          x - 0.25,
          y - 0.42,
          0.3,
          0.5,
          0.1,
          0.5,
          shade(c, 1.12),
          shade(c, 0.86),
          shade(c, 0.72),
        ),
      ),
      [x - 0.25, y - 0.42, x + 0.25, y + 0.2],
    )
    return
  }
  B(s, x - 0.25, y - 0.3, 0, 0.5, 0.5, 0.3, c, k)
  B(s, x - 0.25, y - 0.42, 0.3, 0.5, 0.1, 0.5, c, k + 0.01)
}

export const sign = (
  s: Iso,
  x: number,
  y: number,
  text: string,
  color: string,
  sub?: string,
  _dark = false,
  z = 0,
): void => {
  const [px, py] = s.P(x, y, z)
  const w = text.length * 7.6 + 28 + (sub ? sub.length * 6.2 + 10 : 0)
  s.over.push(
    createElement(
      "g",
      null,
      createElement("rect", {
        x: px - w / 2,
        y: py - 13,
        width: w,
        height: 26,
        rx: 6,
        fill: color,
      }),
      createElement(
        "text",
        {
          x: px - w / 2 + 12,
          y: py + 4.5,
          fontSize: 12.5,
          fontWeight: 800,
          letterSpacing: 0.6,
          fill: DECOR.whiteShort,
        },
        text,
        sub
          ? createElement(
              "tspan",
              { fontWeight: 500, fillOpacity: 0.85, letterSpacing: 0 },
              ` · ${sub}`,
            )
          : null,
      ),
    ),
  )
}

export const bubble = (
  s: Iso,
  x: number,
  y: number,
  txt: string,
  col: string,
  seat = true,
): void => {
  const [cx, cy0] = s.P(x, y, seat ? 0.38 : 0)
  const cy = seat ? cy0 : cy0 - 12
  const bx = cx - 40
  const by = cy - 52
  s.over.push(
    createElement(
      "g",
      null,
      createElement("rect", {
        x: bx - 2,
        y: by - 11,
        width: txt.length * 7 + 14,
        height: 20,
        rx: 10,
        fill: DECOR.whiteShort,
        stroke: col,
        strokeWidth: 1.6,
      }),
      createElement(
        "text",
        {
          x: bx + 5,
          y: by + 3.5,
          fontSize: 12,
          fontWeight: 800,
          fill: col,
        },
        txt,
      ),
    ),
  )
}
