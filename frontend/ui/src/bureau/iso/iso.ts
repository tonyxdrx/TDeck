import { Fragment, cloneElement, createElement, isValidElement, type ReactNode } from "react"

import { DECOR } from "./palette"

export type Point2D = [number, number]
export type Point3D = [number, number, number?]
export type BBox = [number, number, number, number]

export type Item = {
  key: number
  svg: ReactNode
  bb: BBox | null
}

export type IsoOptions = {
  ox?: number
  oy?: number
  tw?: number
  th?: number
  zh?: number
}

export type Iso = {
  room: string | undefined
  readonly ox: number
  readonly oy: number
  readonly tw: number
  readonly th: number
  readonly zh: number
  readonly base: ReactNode[]
  readonly items: Item[]
  readonly over: ReactNode[]
  P: (x: number, y: number, z?: number) => Point2D
  pts: (ps: Point2D[]) => string
  poly: (ps: Point3D[], fill: string, stroke?: string, op?: number, sw?: number) => ReactNode
  floor: (
    x: number,
    y: number,
    w: number,
    d: number,
    fill: string,
    stroke?: string,
    z?: number,
    to?: "base" | "items",
  ) => void
  boxSvg: (
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    top: string,
    left: string,
    right: string,
    op?: number,
    stroke?: string,
  ) => ReactNode
  box: (
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    top: string,
    left: string,
    right: string,
    key?: number,
    op?: number,
    stroke?: string,
  ) => void
  add: (key: number, svg: ReactNode, bb?: BBox | null) => void
  render: () => ReactNode
}

const EPSILON = 1e-6

/** Reproduces Python `round(v, 1)` on IEEE-754 floats (banker's rounding on exact binary ties). */
export const round1 = (v: number): number => {
  if (Number.isInteger(v * 4) && !Number.isInteger(v * 2)) {
    const fl = Math.floor(v * 10)
    return (fl % 2 === 0 ? fl : fl + 1) / 10
  }
  const rounded = Number(v.toFixed(1))
  return Object.is(rounded, -0) ? 0 : rounded
}

const pts = (ps: Point2D[]): string => ps.map(([a, b]) => `${a},${b}`).join(" ")

const before = (a: Item, b: Item): boolean => {
  const A = a.bb!
  const Bb = b.bb!
  if (A[2] <= Bb[0] + EPSILON && !(Bb[3] <= A[1] + EPSILON)) return true
  if (A[3] <= Bb[1] + EPSILON && !(Bb[2] <= A[0] + EPSILON)) return true
  return false
}

type HeapEntry = [key: number, index: number]

const compareEntry = (a: HeapEntry, b: HeapEntry): number =>
  a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]

const pushHeap = (h: HeapEntry[], val: HeapEntry): void => {
  h.push(val)
  let i = h.length - 1
  while (i > 0) {
    const p = (i - 1) >> 1
    if (compareEntry(h[i]!, h[p]!) >= 0) break
    const tmp = h[i]!
    h[i] = h[p]!
    h[p] = tmp
    i = p
  }
}

const popHeap = (h: HeapEntry[]): HeapEntry => {
  const top = h[0]!
  const last = h.pop()!
  if (h.length > 0) {
    h[0] = last
    let i = 0
    const n = h.length
    while (true) {
      const l = 2 * i + 1
      const r = 2 * i + 2
      let s = i
      if (l < n && compareEntry(h[l]!, h[s]!) < 0) s = l
      if (r < n && compareEntry(h[r]!, h[s]!) < 0) s = r
      if (s === i) break
      const tmp = h[i]!
      h[i] = h[s]!
      h[s] = tmp
      i = s
    }
  }
  return top
}

export const createIso = (opts?: IsoOptions): Iso => {
  const ox = opts?.ox ?? 548
  const oy = opts?.oy ?? 104
  const tw = opts?.tw ?? 48
  const th = opts?.th ?? 24
  const zh = opts?.zh ?? 26

  const base: ReactNode[] = []
  const items: Item[] = []
  const over: ReactNode[] = []
  let room: string | undefined
  const mark = (node: ReactNode): ReactNode =>
    !room
      ? node
      : isValidElement(node) && typeof node.type === "string"
        ? cloneElement(node, { "data-room": room } as never)
        : createElement("g", { "data-room": room }, node)
  for (const list of [base, over]) {
    const push = list.push.bind(list)
    list.push = (...nodes) => push(...nodes.map(mark))
  }

  const P = (x: number, y: number, z = 0): Point2D => [
    round1(ox + ((x - y) * tw) / 2),
    round1(oy + ((x + y) * th) / 2 - z * zh),
  ]

  const poly = (ps: Point3D[], fill: string, stroke?: string, op?: number, sw = 1): ReactNode => {
    const points = pts(ps.map(([x, y, z = 0]) => P(x, y, z)))
    const props: Record<string, string | number> = { points, fill }
    if (op !== undefined) props.fillOpacity = op
    if (stroke !== undefined) {
      props.stroke = stroke
      props.strokeWidth = sw
      props.strokeLinejoin = "round"
    }
    return createElement("polygon", props)
  }

  const floor = (
    x: number,
    y: number,
    w: number,
    d: number,
    fill: string,
    stroke?: string,
    z = 0,
    to: "base" | "items" = "base",
  ): void => {
    const g = poly(
      [
        [x, y, z],
        [x + w, y, z],
        [x + w, y + d, z],
        [x, y + d, z],
      ],
      fill,
      stroke,
      undefined,
      1,
    )
    if (to === "base") {
      base.push(g)
    } else {
      items.push({ key: x + y, svg: mark(g), bb: null })
    }
  }

  const boxSvg = (
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    top: string,
    left: string,
    right: string,
    op?: number,
    stroke?: string,
  ): ReactNode =>
    createElement(
      Fragment,
      null,
      poly(
        [
          [x, y + d, z],
          [x + w, y + d, z],
          [x + w, y + d, z + h],
          [x, y + d, z + h],
        ],
        left,
        stroke,
        op,
      ),
      poly(
        [
          [x + w, y, z],
          [x + w, y + d, z],
          [x + w, y + d, z + h],
          [x + w, y, z + h],
        ],
        right,
        stroke,
        op,
      ),
      poly(
        [
          [x, y, z + h],
          [x + w, y, z + h],
          [x + w, y + d, z + h],
          [x, y + d, z + h],
        ],
        top,
        stroke,
        op,
      ),
    )

  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    top: string,
    left: string,
    right: string,
    key?: number,
    op?: number,
    stroke?: string,
  ): void => {
    items.push({
      key: key ?? x + w + y + d,
      svg: mark(boxSvg(x, y, z, w, d, h, top, left, right, op, stroke)),
      bb: [x, y, x + w, y + d],
    })
  }

  const add = (key: number, svg: ReactNode, bb: BBox | null = null): void => {
    items.push({ key, svg: mark(svg), bb })
  }

  const render = (): ReactNode => {
    const fixed = items.filter((it) => it.bb === null || it.key < 0)
    const rest = items.filter((it) => !(it.bb === null || it.key < 0))
    const n = rest.length

    const indeg = Array.from({ length: n }, () => 0)
    const adj: number[][] = Array.from({ length: n }, () => [])
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i !== j && before(rest[i]!, rest[j]!) && !before(rest[j]!, rest[i]!)) {
          adj[i]!.push(j)
          indeg[j]! += 1
        }
      }
    }

    const h: HeapEntry[] = []
    for (let i = 0; i < n; i++) {
      if (indeg[i] === 0) pushHeap(h, [rest[i]!.key, i])
    }

    const out: number[] = []
    const seen = new Set<number>()
    while (out.length < n) {
      if (h.length === 0) {
        let best: HeapEntry | null = null
        for (let i = 0; i < n; i++) {
          if (seen.has(i)) continue
          const cand: HeapEntry = [rest[i]!.key, i]
          if (best === null || compareEntry(cand, best) < 0) best = cand
        }
        indeg[best![1]] = 0
        h.push(best!)
      }
      const [, i] = popHeap(h)
      if (seen.has(i)) continue
      seen.add(i)
      out.push(i)
      for (const j of adj[i]!) {
        indeg[j]! -= 1
        if (indeg[j]! <= 0 && !seen.has(j)) {
          pushHeap(h, [rest[j]!.key, j])
        }
      }
    }

    fixed.sort((a, b) => a.key - b.key)

    return createElement(
      Fragment,
      null,
      ...base,
      ...fixed.map((it) => it.svg),
      ...out.map((i) => rest[i]!.svg),
      ...over,
    )
  }

  return {
    get room() {
      return room
    },
    set room(value: string | undefined) {
      room = value
    },
    ox,
    oy,
    tw,
    th,
    zh,
    base,
    items,
    over,
    P,
    pts,
    poly,
    floor,
    boxSvg,
    box,
    add,
    render,
  }
}

export const shade = (hex: string, f: number): string => {
  const h = hex.startsWith("#") ? hex.slice(1) : hex
  let r = parseInt(h.slice(0, 2), 16)
  let g = parseInt(h.slice(2, 4), 16)
  let b = parseInt(h.slice(4, 6), 16)
  if (f < 1) {
    r = Math.trunc(r * f)
    g = Math.trunc(g * f)
    b = Math.trunc(b * f)
  } else {
    r = Math.trunc(r + (255 - r) * (f - 1))
    g = Math.trunc(g + (255 - g) * (f - 1))
    b = Math.trunc(b + (255 - b) * (f - 1))
  }
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`
}

export const B = (
  s: Iso,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  c: string,
  key?: number,
  op?: number,
): void => {
  s.box(x, y, z, w, d, h, shade(c, 1.12), shade(c, 0.86), shade(c, 0.72), key, op)
}

export const wallX = (
  s: Iso,
  x1: number,
  x2: number,
  y: number,
  h: number,
  c: string,
  glass = false,
  key?: number,
): void => {
  if (glass) {
    s.box(
      x1,
      y - 0.04,
      0,
      x2 - x1,
      0.08,
      h,
      DECOR.glassTop,
      DECOR.glassLeft,
      DECOR.glassRight,
      key,
      0.45,
      DECOR.glassStroke,
    )
  } else {
    B(s, x1, y - 0.07, 0, x2 - x1, 0.14, h, c, key)
  }
}

export const wallY = (
  s: Iso,
  y1: number,
  y2: number,
  x: number,
  h: number,
  c: string,
  glass = false,
  key?: number,
): void => {
  if (glass) {
    s.box(
      x - 0.04,
      y1,
      0,
      0.08,
      y2 - y1,
      h,
      DECOR.glassTop,
      DECOR.glassLeft,
      DECOR.glassRight,
      key,
      0.45,
      DECOR.glassStroke,
    )
  } else {
    B(s, x - 0.07, y1, 0, 0.14, y2 - y1, h, c, key)
  }
}
