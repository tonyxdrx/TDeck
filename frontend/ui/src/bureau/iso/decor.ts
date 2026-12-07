import { Fragment, createElement } from "react"

import "./decor-anim.css"
import { B, type Iso, shade } from "./iso"
import { DECOR, LABEL, ROOM, WALL_BAND } from "./palette"

const SHELF_BOOK_COLORS = [
  DECOR.bookRed,
  DECOR.bookAmber,
  DECOR.bookGreen,
  WALL_BAND.page,
  WALL_BAND.rech,
  DECOR.sofaSeat,
  DECOR.bookTeal,
  WALL_BAND.chef,
  DECOR.bookIndigo,
  DECOR.bookLime,
  DECOR.bookRose,
  DECOR.bookSky,
] as const

const SERVER_LED_COLORS = [DECOR.tableGreen, DECOR.frameCyan, DECOR.bookAmber] as const

const AQUARIUM_FISH = [
  [0.35, 0.62, WALL_BAND.chef],
  [0.8, 0.75, DECOR.fishYellow],
  [0.6, 0.55, DECOR.sofaSeat],
] as const

const CUP_COLORS = [DECOR.bookRed, WALL_BAND.page, DECOR.bookGreen] as const

const STRING_LIGHT_COLORS = [
  DECOR.arcadeRose,
  DECOR.fishYellow,
  DECOR.frameCyan,
  DECOR.beanbagLime,
  DECOR.flowerPink,
] as const

export const shelf = (s: Iso, x: number, y: number, dark: boolean, _wall = "x"): void => {
  B(s, x, y, 0, 1.6, 0.42, 1.15, dark ? DECOR.shelfDark : DECOR.shelfLight)
  const k = x + 1.6 + y + 0.42 + 0.01
  const rows: readonly [number, number][] = [
    [0.12, 0.48],
    [0.62, 0.98],
  ]
  for (let row = 0; row < rows.length; row++) {
    const [z0, z1] = rows[row]!
    let xx = x + 0.1
    let i = row * 5
    while (xx < x + 1.45) {
      const w = 0.08 + 0.04 * ((i * 7) % 3)
      const hh = z1 - 0.06 * ((i * 5) % 3)
      s.add(
        k,
        s.poly(
          [
            [xx, y + 0.43, z0],
            [xx + w, y + 0.43, z0],
            [xx + w, y + 0.43, hh],
            [xx, y + 0.43, hh],
          ],
          SHELF_BOOK_COLORS[i % SHELF_BOOK_COLORS.length]!,
        ),
        [x, y, x + 1.6, y + 0.42],
      )
      xx += w + 0.025
      i += 1
    }
  }
}

export const rug = (
  s: Iso,
  x: number,
  y: number,
  w: number,
  d: number,
  c1: string,
  c2: string,
): void => {
  s.base.push(
    s.poly(
      [
        [x, y, 0.01],
        [x + w, y, 0.01],
        [x + w, y + d, 0.01],
        [x, y + d, 0.01],
      ],
      c1,
    ),
  )
  s.base.push(
    s.poly(
      [
        [x + 0.2, y + 0.2, 0.012],
        [x + w - 0.2, y + 0.2, 0.012],
        [x + w - 0.2, y + d - 0.2, 0.012],
        [x + 0.2, y + d - 0.2, 0.012],
      ],
      "none",
      c2,
      undefined,
      2,
    ),
  )
}

export const frame = (
  s: Iso,
  x: number,
  z: number,
  w: number,
  h: number,
  c: string,
  face: "x" | "y" = "x",
  inner?: string,
): void => {
  if (face === "x") {
    s.add(
      -9,
      s.poly(
        [
          [x, 0.09, z],
          [x + w, 0.09, z],
          [x + w, 0.09, z + h],
          [x, 0.09, z + h],
        ],
        c,
        DECOR.frameStroke,
        undefined,
        1.5,
      ),
    )
    if (inner) {
      s.add(
        -8.9,
        s.poly(
          [
            [x + 0.12, 0.1, z + 0.12],
            [x + w * 0.55, 0.1, z + 0.12],
            [x + w * 0.55, 0.1, z + h * 0.6],
            [x + 0.12, 0.1, z + h * 0.6],
          ],
          inner,
        ),
      )
    }
  } else {
    s.add(
      -9,
      s.poly(
        [
          [0.09, x, z],
          [0.09, x + w, z],
          [0.09, x + w, z + h],
          [0.09, x, z + h],
        ],
        c,
        DECOR.frameStroke,
        undefined,
        1.5,
      ),
    )
    if (inner) {
      s.add(
        -8.9,
        s.poly(
          [
            [0.1, x + 0.12, z + 0.12],
            [0.1, x + w * 0.55, z + 0.12],
            [0.1, x + w * 0.55, z + h * 0.6],
            [0.1, x + 0.12, z + h * 0.6],
          ],
          inner,
        ),
      )
    }
  }
}

export const lamp = (s: Iso, x: number, y: number, dark: boolean): void => {
  B(s, x - 0.08, y - 0.08, 0, 0.16, 0.16, 1.0, DECOR.lampPole)
  const [cx, cy] = s.P(x, y, 1.15)
  const shadePath = createElement("path", {
    d: `M${cx - 10} ${cy + 6}l4 -14h12l4 14z`,
    fill: DECOR.frameGold,
    className: "decor-lamp-shade",
    style: { animationDelay: `${-((Math.abs(Math.round(x * 3 + y * 5)) % 7) * 0.5).toFixed(2)}s` },
  })
  const g = dark
    ? createElement(
        Fragment,
        null,
        createElement("circle", {
          cx,
          cy: cy + 18,
          r: 46,
          fill: "url(#glow)",
          className: "decor-lamp-glow",
        }),
        shadePath,
      )
    : shadePath
  s.add(x + y + 0.2, g, [x - 0.1, y - 0.1, x + 0.1, y + 0.1])
}

export const beanbag = (s: Iso, x: number, y: number, c: string): void => {
  const [cx, cy] = s.P(x, y, 0)
  s.add(
    x + y,
    createElement(
      Fragment,
      null,
      createElement("ellipse", { cx, cy: cy - 6, rx: 20, ry: 13, fill: c }),
      createElement("ellipse", {
        cx: cx - 4,
        cy: cy - 11,
        rx: 10,
        ry: 5,
        fill: shade(c, 1.3),
        fillOpacity: 0.7,
      }),
    ),
    [x - 0.4, y - 0.4, x + 0.4, y + 0.4],
  )
}

export const server = (s: Iso, x: number, y: number, _dark = false): void => {
  B(s, x, y, 0, 0.7, 0.6, 1.3, DECOR.frameStroke)
  const k = x + 0.7 + y + 0.6 + 0.01
  for (let i = 0; i < 6; i++) {
    const zz = 0.15 + i * 0.18
    for (let j = 0; j < SERVER_LED_COLORS.length; j++) {
      const [px, py] = s.P(x + 0.7, y + 0.12 + j * 0.12, zz)
      s.add(
        k,
        createElement("circle", {
          cx: px,
          cy: py,
          r: 1.6,
          fill: SERVER_LED_COLORS[j]!,
          className: "decor-led",
          style: { animationDelay: `${-(((i * 7 + j * 13) % 11) * 0.31).toFixed(2)}s` },
        }),
        [x, y, x + 0.7, y + 0.6],
      )
    }
  }
}

export const aquarium = (s: Iso, x: number, y: number): void => {
  B(s, x, y, 0, 1.3, 0.5, 0.4, DECOR.aquariumStand)
  s.box(
    x + 0.05,
    y + 0.05,
    0.4,
    1.2,
    0.4,
    0.55,
    DECOR.aquariumTop,
    DECOR.aquariumLeft,
    DECOR.bookSky,
    undefined,
    0.75,
  )
  const k = x + 1.3 + y + 0.5 + 0.02
  for (let idx = 0; idx < AQUARIUM_FISH.length; idx++) {
    const [fx, fz, c] = AQUARIUM_FISH[idx]!
    const [px, py] = s.P(x + fx, y + 0.46, fz)
    s.add(
      k,
      createElement(
        "g",
        {
          className: "decor-fish",
          style: {
            animationDuration: `${(4.2 + idx * 0.8).toFixed(1)}s`,
            animationDelay: `${(-idx * 1.4).toFixed(1)}s`,
          },
        },
        createElement("ellipse", { cx: px, cy: py, rx: 4, ry: 2.4, fill: c }),
        createElement("path", { d: `M${px + 4} ${py}l3 -2.5v5z`, fill: c }),
      ),
      [x, y, x + 1.3, y + 0.5],
    )
  }
}

export const arcade = (s: Iso, x: number, y: number): void => {
  B(s, x, y, 0, 0.6, 0.6, 1.25, ROOM.rech.sign)
  const [px, py] = s.P(x + 0.6, y + 0.3, 0.95)
  s.add(
    x + 0.6 + y + 0.6 + 0.01,
    createElement(
      Fragment,
      null,
      createElement("rect", {
        x: px - 6,
        y: py - 10,
        width: 13,
        height: 11,
        rx: 2,
        fill: DECOR.frameDark,
        stroke: DECOR.frameCyan,
      }),
      createElement("circle", { cx: px - 2, cy: py + 8, r: 2, fill: DECOR.arcadeRose }),
      createElement("circle", { cx: px + 4, cy: py + 9, r: 2, fill: DECOR.fishYellow }),
    ),
    [x, y, x + 0.6, y + 0.6],
  )
}

export const fridge = (s: Iso, x: number, y: number): void => {
  B(s, x, y, 0, 0.7, 0.6, 1.3, LABEL.light.border)
}

export const cups = (s: Iso, x: number, y: number, z: number): void => {
  for (let i = 0; i < CUP_COLORS.length; i++) {
    const [px, py] = s.P(x + i * 0.25, y, z)
    s.add(
      x + y + 3,
      createElement(
        Fragment,
        null,
        createElement("rect", {
          x: px - 3,
          y: py - 7,
          width: 6,
          height: 7,
          rx: 1.5,
          fill: CUP_COLORS[i]!,
        }),
        ...[0, 1, 2].map((sIdx) => {
          const sx = px - 2 + sIdx * 2
          return createElement("path", {
            d: `M${sx} ${py - 9}q-1 -2 0 -4t0 -3`,
            stroke: DECOR.whiteShort,
            strokeWidth: 1.1,
            strokeLinecap: "round",
            fill: "none",
            opacity: 0,
            className: "decor-steam",
            style: { animationDelay: `${(sIdx * 0.4 + i * 0.25).toFixed(2)}s` },
          })
        }),
      ),
      [x + i * 0.25 - 0.05, y - 0.05, x + i * 0.25 + 0.05, y + 0.05],
    )
  }
}

export const stringLights = (s: Iso, x1: number, x2: number, y: number, z: number): void => {
  const n = Math.trunc((x2 - x1) / 0.45)
  let d = "M"
  const pts: [number, number, string][] = []
  for (let i = 0; i <= n; i++) {
    const xx = x1 + (i * (x2 - x1)) / n
    const zz = z - 0.12 * (i % 2 ? 1 : 0)
    const [px, py] = s.P(xx, y, zz)
    d += `${px} ${py} `
    pts.push([px, py, STRING_LIGHT_COLORS[i % 5]!])
  }
  s.add(
    -7,
    createElement(
      Fragment,
      null,
      createElement("path", { d, fill: "none", stroke: LABEL.light.muted, strokeWidth: 1 }),
      ...pts.map(([a, b, c], i) =>
        createElement("circle", {
          cx: a,
          cy: b + 3,
          r: 3,
          fill: c,
          className: "decor-bulb",
          style: { animationDelay: `${(i * 0.2).toFixed(1)}s` },
        }),
      ),
    ),
  )
}

export const coffeeMachine = (s: Iso, x = 7.5, y = 10.8, z = 0.55): void => {
  const [sx, sy] = s.P(x + 0.22, y + 0.2, z + 0.45)
  const [lx, ly] = s.P(x + 0.45, y + 0.2, z + 0.3)
  s.add(
    x + 0.45 + y + 0.4 + 0.02,
    createElement(
      Fragment,
      null,
      createElement("circle", {
        cx: lx,
        cy: ly,
        r: 1.8,
        fill: DECOR.tableGreen,
        opacity: 0,
        className: "decor-coffee-led",
      }),
      ...[0, 1].map((idx) => {
        const px = sx - 1.5 + idx * 3
        return createElement("path", {
          d: `M${px} ${sy - 2}q-1 -2 0 -4t0 -3`,
          stroke: DECOR.whiteShort,
          strokeWidth: 1.1,
          strokeLinecap: "round",
          fill: "none",
          opacity: 0,
          className: "decor-steam",
          style: { animationDelay: `${(idx * 0.55).toFixed(2)}s` },
        })
      }),
    ),
    [x, y, x + 0.45, y + 0.4],
  )
}

const GARDEN_CLOUDS: readonly [x: number, y: number, z: number, dur: number, delay: number][] = [
  [1.2, 11.4, 2.7, 19, -4],
  [3.4, 14.5, 2.9, 23, -11],
  [0.6, 15.2, 3.1, 26, -17],
]

const GARDEN_BIRDS: readonly [x: number, y: number, z: number, dur: number, delay: number][] = [
  [1.6, 12.6, 3.0, 14, -2],
  [3.0, 15.4, 3.3, 17, -9],
]

export const gardenSky = (s: Iso, dark: boolean): void => {
  const cloudFill = dark ? LABEL.dark.border : DECOR.whiteShort
  const cloudOpacity = dark ? 0.35 : 0.72
  for (const [cx0, cy0, cz0, dur, delay] of GARDEN_CLOUDS) {
    const [px, py] = s.P(cx0, cy0, cz0)
    s.over.push(
      createElement(
        "g",
        {
          className: "decor-cloud",
          opacity: 0,
          style: { animationDuration: `${dur}s`, animationDelay: `${delay}s` },
        },
        createElement("ellipse", {
          cx: px,
          cy: py,
          rx: 14,
          ry: 6.5,
          fill: cloudFill,
          fillOpacity: cloudOpacity,
        }),
        createElement("ellipse", {
          cx: px - 8,
          cy: py + 2,
          rx: 9,
          ry: 4.5,
          fill: cloudFill,
          fillOpacity: cloudOpacity,
        }),
        createElement("ellipse", {
          cx: px + 9,
          cy: py + 2,
          rx: 10,
          ry: 4.5,
          fill: cloudFill,
          fillOpacity: cloudOpacity,
        }),
      ),
    )
  }

  const birdStroke = dark ? LABEL.dark.muted : LABEL.light.fg
  for (const [bx0, by0, bz0, dur, delay] of GARDEN_BIRDS) {
    const [px, py] = s.P(bx0, by0, bz0)
    s.over.push(
      createElement(
        "g",
        {
          className: "decor-bird",
          opacity: 0,
          style: { animationDuration: `${dur}s`, animationDelay: `${delay}s` },
        },
        createElement("path", {
          d: `M${px - 5} ${py + 1.5}Q${px - 2.5} ${py - 2.5} ${px} ${py}Q${px + 2.5} ${py - 2.5} ${px + 5} ${py + 1.5}`,
          fill: "none",
          stroke: birdStroke,
          strokeWidth: 1.5,
          strokeLinecap: "round",
        }),
      ),
    )
  }
}
