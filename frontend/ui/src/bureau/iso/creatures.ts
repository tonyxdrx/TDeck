import { Fragment, createElement, type ReactNode } from "react"

import { type Iso, shade } from "./iso"
import { type AgentState, label } from "./label"
import { CREATURE_COLOR, CREATURE_PART, DECOR, ROOM, STATE } from "./palette"

export type CreaturePose = "armsup" | "headhand" | "tilt" | null

const el = createElement

const eyes = (
  x: number,
  y: number,
  dx = 4.2,
  r = 2.6,
  col: string = CREATURE_PART.eyeDark,
): ReactNode =>
  el(
    "g",
    { className: "cr-eyes" },
    el("circle", { cx: x - dx, cy: y, r, fill: col }),
    el("circle", { cx: x + dx, cy: y, r, fill: col }),
    el("circle", { cx: x - dx + 0.9, cy: y - 0.9, r: r * 0.38, fill: DECOR.whiteShort }),
    el("circle", { cx: x + dx + 0.9, cy: y - 0.9, r: r * 0.38, fill: DECOR.whiteShort }),
  )

const blush = (x: number, y: number, dx = 7): ReactNode =>
  el(
    Fragment,
    null,
    el("ellipse", {
      cx: x - dx,
      cy: y,
      rx: 2.6,
      ry: 1.5,
      fill: CREATURE_PART.blush,
      fillOpacity: 0.55,
    }),
    el("ellipse", {
      cx: x + dx,
      cy: y,
      rx: 2.6,
      ry: 1.5,
      fill: CREATURE_PART.blush,
      fillOpacity: 0.55,
    }),
  )

const smile = (x: number, y: number, w = 4, col: string = CREATURE_PART.eyeDark): ReactNode =>
  el("path", {
    d: `M${x - w} ${y}q${w} ${w * 0.8} ${w * 2} 0`,
    fill: "none",
    stroke: col,
    strokeWidth: 1.5,
    strokeLinecap: "round",
  })

const arms = (c: string, pose: CreaturePose): ReactNode => {
  if (pose === "armsup") {
    return el(
      Fragment,
      null,
      el("rect", {
        x: -18,
        y: -40,
        width: 6.5,
        height: 19,
        rx: 3.2,
        fill: c,
        transform: "rotate(-20 -15 -22)",
      }),
      el("rect", {
        x: 11.5,
        y: -40,
        width: 6.5,
        height: 19,
        rx: 3.2,
        fill: c,
        transform: "rotate(20 15 -22)",
      }),
    )
  }
  if (pose === "headhand") {
    return el(
      Fragment,
      null,
      el("rect", {
        x: 8,
        y: -46,
        width: 6.5,
        height: 22,
        rx: 3.2,
        fill: c,
        transform: "rotate(-28 11 -24)",
      }),
      el("path", {
        d: "M-15 -46q-3 4 0 6q3 -2 0 -6z",
        fill: CREATURE_PART.sweat,
      }),
    )
  }
  return null
}

const bodyGroup = (...children: ReactNode[]): ReactNode =>
  el("g", { className: "cr-body" }, ...children)

const headGroup = (pose: CreaturePose, ...children: ReactNode[]): ReactNode =>
  el(
    "g",
    { className: "cr-look" },
    el(
      "g",
      { className: "cr-head", transform: pose === "tilt" ? "rotate(-12 0 -22)" : undefined },
      ...children,
    ),
  )

const dog = (c: string, d: string, pose: CreaturePose): ReactNode => {
  const hy = -31
  return el(
    Fragment,
    null,
    bodyGroup(
      el("path", {
        className: "cr-detail",
        d: "M10 -6c10 -2 12 -12 7 -17c0 6 -4 9 -9 10z",
        fill: c,
      }),
      el("rect", { x: -11, y: -22, width: 22, height: 22, rx: 9, fill: c }),
      el("ellipse", { cx: 0, cy: -9, rx: 6.5, ry: 8, fill: CREATURE_PART.dogBelly }),
      arms(c, pose),
    ),
    headGroup(
      pose,
      el("path", { d: `M-12 ${hy - 3}l1 -13l9 7z`, fill: c }),
      el("path", { d: `M12 ${hy - 3}l-1 -13l-9 7z`, fill: c }),
      el("path", { d: `M-10.5 ${hy - 5}l0.6 -7l4.5 4z`, fill: d }),
      el("path", { d: `M10.5 ${hy - 5}l-0.6 -7l-4.5 4z`, fill: d }),
      el("ellipse", { cx: 0, cy: hy, rx: 13, ry: 11.5, fill: c }),
      el("ellipse", { cx: 0, cy: hy + 5, rx: 7.5, ry: 5.5, fill: CREATURE_PART.dogBelly }),
      eyes(0, hy - 1.5, 4.8, 2.7),
      el("ellipse", { cx: 0, cy: hy + 3.2, rx: 2.4, ry: 1.7, fill: CREATURE_PART.eyeDark }),
      el("path", {
        d: `M0 ${hy + 4.8}v1.5M-2.5 ${hy + 6.5}q2.5 2 5 0`,
        stroke: CREATURE_PART.eyeDark,
        strokeWidth: 1.2,
        fill: "none",
        strokeLinecap: "round",
      }),
      el("ellipse", { cx: 1.5, cy: hy + 8.6, rx: 1.6, ry: 1.9, fill: CREATURE_PART.blush }),
      blush(0, hy + 3, 9),
    ),
  )
}

const alien = (c: string, d: string, l: string, pose: CreaturePose): ReactNode => {
  const fy = -10
  const hy = fy - 28
  let alienArms: ReactNode
  if (pose === "armsup") {
    alienArms = el("path", {
      d: `M-8 ${fy - 12}l-7 -8M8 ${fy - 12}l7 -8`,
      stroke: c,
      strokeWidth: 3.5,
      strokeLinecap: "round",
    })
  } else if (pose === "headhand") {
    alienArms = el(
      Fragment,
      null,
      el("path", {
        d: `M8 ${fy - 12}q8 -6 2 -16`,
        stroke: c,
        strokeWidth: 3.5,
        fill: "none",
        strokeLinecap: "round",
      }),
      el("path", {
        d: `M-17 ${fy - 36}q-3 4 0 6q3 -2 0 -6z`,
        fill: CREATURE_PART.sweat,
      }),
    )
  } else {
    alienArms = el("path", {
      d: `M-8 ${fy - 9}l-5 5M8 ${fy - 9}l5 5`,
      stroke: c,
      strokeWidth: 3.5,
      strokeLinecap: "round",
    })
  }

  return el(
    Fragment,
    null,
    bodyGroup(
      el("ellipse", { cx: 0, cy: 1, rx: 10, ry: 3, fill: c, fillOpacity: 0.25 }),
      el("ellipse", { cx: 0, cy: fy + 2, rx: 15, ry: 5, fill: DECOR.laptopLid }),
      el("ellipse", { cx: 0, cy: fy, rx: 15, ry: 4, fill: DECOR.laptopBaseLight }),
      el("circle", { cx: -8, cy: fy + 3, r: 1.3, fill: DECOR.flowerYellow }),
      el("circle", { cx: 0, cy: fy + 4.5, r: 1.3, fill: DECOR.frameCyan }),
      el("circle", { cx: 8, cy: fy + 3, r: 1.3, fill: DECOR.flowerPink }),
      el("rect", { x: -8, y: fy - 17, width: 16, height: 16, rx: 7, fill: c }),
      alienArms,
    ),
    headGroup(
      pose,
      el("path", { d: `M-5 ${hy - 11}l-4 -8M5 ${hy - 11}l4 -8`, stroke: d, strokeWidth: 1.8 }),
      el("circle", { cx: -9, cy: hy - 19, r: 2.6, fill: DECOR.flowerYellow }),
      el("circle", { cx: 9, cy: hy - 19, r: 2.6, fill: DECOR.flowerYellow }),
      el("ellipse", { cx: 0, cy: hy, rx: 14, ry: 12, fill: c }),
      el("ellipse", { cx: -3, cy: hy - 6, rx: 6, ry: 2.5, fill: l, fillOpacity: 0.6 }),
      el(
        "g",
        { className: "cr-eyes" },
        el("ellipse", { cx: -5, cy: hy + 1, rx: 4, ry: 5, fill: CREATURE_PART.eyeDark }),
        el("ellipse", { cx: 5, cy: hy + 1, rx: 4, ry: 5, fill: CREATURE_PART.eyeDark }),
        el("circle", { cx: -4, cy: hy - 1, r: 1.5, fill: DECOR.whiteShort }),
        el("circle", { cx: 6, cy: hy - 1, r: 1.5, fill: DECOR.whiteShort }),
      ),
      smile(-2, hy + 7, 2),
      blush(0, hy + 5, 10),
    ),
  )
}

const mushroom = (c: string, pose: CreaturePose): ReactNode =>
  el(
    Fragment,
    null,
    bodyGroup(
      el("rect", {
        x: -10,
        y: -24,
        width: 20,
        height: 24,
        rx: 8,
        fill: CREATURE_PART.mushroomStem,
      }),
      arms(CREATURE_PART.mushroomStem, pose),
    ),
    headGroup(
      pose,
      eyes(0, -15, 4.2, 2.5),
      smile(-2.5, -10, 2.5),
      blush(0, -11, 7.5),
      el(
        "g",
        { className: "cr-detail" },
        el("path", { d: "M-19 -24q0 -20 19 -20q19 0 19 20q-19 6 -38 0z", fill: c }),
        el("circle", { cx: -9, cy: -33, r: 3.4, fill: CREATURE_PART.mushroomDot }),
        el("circle", { cx: 6, cy: -37, r: 2.6, fill: CREATURE_PART.mushroomDot }),
        el("circle", { cx: 11, cy: -28, r: 2.2, fill: CREATURE_PART.mushroomDot }),
        el("circle", { cx: -1, cy: -27, r: 1.8, fill: CREATURE_PART.mushroomDot }),
      ),
    ),
  )

const penguin = (c: string, pose: CreaturePose): ReactNode => {
  let wings: ReactNode
  if (pose === "armsup") {
    wings = el("path", {
      d: "M-13 -18l-8 -12M13 -18l8 -12",
      stroke: c,
      strokeWidth: 5,
      strokeLinecap: "round",
    })
  } else if (pose === "headhand") {
    wings = el(
      Fragment,
      null,
      el("path", {
        d: "M13 -18q8 -10 -1 -20",
        stroke: c,
        strokeWidth: 5,
        fill: "none",
        strokeLinecap: "round",
      }),
      el("path", { d: "M-17 -44q-3 4 0 6q3 -2 0 -6z", fill: CREATURE_PART.sweat }),
    )
  } else {
    wings = el("path", {
      d: "M-13 -18q-6 6 -4 12M13 -18q6 6 4 12",
      stroke: c,
      strokeWidth: 5,
      fill: "none",
      strokeLinecap: "round",
    })
  }

  return el(
    Fragment,
    null,
    bodyGroup(
      el("ellipse", { cx: -6, cy: 0, rx: 5, ry: 2.5, fill: DECOR.bookAmber }),
      el("ellipse", { cx: 6, cy: 0, rx: 5, ry: 2.5, fill: DECOR.bookAmber }),
      el("path", { d: "M-13 -2v-26a13 13 0 0 1 26 0v26z", fill: c }),
      el("path", { d: "M-8.5 -2v-20a8.5 9 0 0 1 17 0v20z", fill: CREATURE_PART.penguinWhite }),
      wings,
    ),
    headGroup(
      pose,
      el("path", {
        d: "M-9 -33q4 -5 9 -1q5 -4 9 1q-1 6 -9 6q-8 0 -9 -6z",
        fill: CREATURE_PART.penguinWhite,
      }),
      eyes(0, -32, 4.4, 2.5),
      el("path", { d: "M-3 -28h6l-3 3.5z", fill: DECOR.bookAmber }),
      blush(0, -27, 8),
    ),
  )
}

const robot = (c: string, d: string, l: string, pose: CreaturePose): ReactNode => {
  const hy = -31
  return el(
    Fragment,
    null,
    bodyGroup(
      el("rect", { x: -11, y: -22, width: 22, height: 22, rx: 5, fill: c }),
      el("rect", { x: -6, y: -16, width: 12, height: 7, rx: 2, fill: d }),
      el("circle", { cx: -2.5, cy: -12.5, r: 1.4, fill: ROOM.reun.wall }),
      el("circle", { cx: 2.5, cy: -12.5, r: 1.4, fill: DECOR.flowerRed }),
      arms(c, pose),
    ),
    headGroup(
      pose,
      el(
        "g",
        { className: "cr-detail" },
        el("path", { d: `M0 ${hy - 13}v-6`, stroke: d, strokeWidth: 2 }),
        el("circle", { cx: 0, cy: hy - 20, r: 3, fill: CREATURE_PART.robotAntenna }),
      ),
      el("rect", { x: -13, y: hy - 12, width: 26, height: 23, rx: 6, fill: l }),
      el("rect", {
        x: -10,
        y: hy - 8.5,
        width: 20,
        height: 15,
        rx: 4,
        fill: CREATURE_PART.robotScreen,
      }),
      el(
        "g",
        { className: "cr-eyes" },
        el("rect", { x: -7, y: hy - 4.5, width: 4.5, height: 5, rx: 2, fill: DECOR.frameCyan }),
        el("rect", { x: 2.5, y: hy - 4.5, width: 4.5, height: 5, rx: 2, fill: DECOR.frameCyan }),
      ),
      el("path", {
        d: `M-3 ${hy + 3}q3 2.5 6 0`,
        stroke: DECOR.frameCyan,
        strokeWidth: 1.4,
        fill: "none",
        strokeLinecap: "round",
      }),
      el("rect", { x: -15.5, y: hy - 4, width: 3, height: 7, rx: 1.2, fill: d }),
      el("rect", { x: 12.5, y: hy - 4, width: 3, height: 7, rx: 1.2, fill: d }),
    ),
  )
}

const cat = (c: string, l: string, pose: CreaturePose): ReactNode => {
  const hy = -31
  return el(
    Fragment,
    null,
    bodyGroup(
      el("path", {
        className: "cr-detail",
        d: "M-10 -3c-12 2 -16 -12 -8 -18",
        stroke: c,
        strokeWidth: 4,
        fill: "none",
        strokeLinecap: "round",
      }),
      el("rect", { x: -11, y: -22, width: 22, height: 22, rx: 10, fill: c }),
      el("ellipse", { cx: 0, cy: -9, rx: 6, ry: 7, fill: l }),
      arms(c, pose),
    ),
    headGroup(
      pose,
      el("path", { d: `M-12 ${hy - 3}l1 -14l9 8z`, fill: c }),
      el("path", { d: `M12 ${hy - 3}l-1 -14l-9 8z`, fill: c }),
      el("path", { d: `M-10 ${hy - 6}l0.5 -7l4 4z`, fill: CREATURE_PART.catEarInner }),
      el("path", { d: `M10 ${hy - 6}l-0.5 -7l-4 4z`, fill: CREATURE_PART.catEarInner }),
      el("ellipse", { cx: 0, cy: hy, rx: 13, ry: 11.5, fill: c }),
      eyes(0, hy - 1, 4.6, 2.7),
      el("path", { d: `M-1.5 ${hy + 3.5}h3l-1.5 1.6z`, fill: CREATURE_PART.blush }),
      el("path", {
        d: `M-3 ${hy + 6}q1.5 1.5 3 0q1.5 1.5 3 0`,
        fill: "none",
        stroke: CREATURE_PART.eyeDark,
        strokeWidth: 1.2,
        strokeLinecap: "round",
      }),
      el("path", {
        d: `M-7 ${hy + 4}h-8M-7 ${hy + 6.5}l-7 2M7 ${hy + 4}h8M7 ${hy + 6.5}l7 2`,
        stroke: CREATURE_PART.catWhisker,
        strokeWidth: 0.9,
        strokeLinecap: "round",
      }),
    ),
  )
}

const bee = (c: string, pose: CreaturePose): ReactNode => {
  const hy = -31
  return el(
    Fragment,
    null,
    bodyGroup(
      el("ellipse", {
        cx: -9,
        cy: -24,
        rx: 7,
        ry: 10,
        fill: CREATURE_PART.beeWingFill,
        fillOpacity: 0.85,
        stroke: DECOR.postitBlue,
        transform: "rotate(-25 -9 -24)",
      }),
      el("ellipse", {
        cx: 9,
        cy: -24,
        rx: 7,
        ry: 10,
        fill: CREATURE_PART.beeWingFill,
        fillOpacity: 0.85,
        stroke: DECOR.postitBlue,
        transform: "rotate(25 9 -24)",
      }),
      el("rect", { x: -12, y: -22, width: 24, height: 22, rx: 11, fill: c }),
      el("rect", { x: -12, y: -15, width: 24, height: 4, fill: CREATURE_PART.beeStripe }),
      el("rect", { x: -11, y: -7, width: 22, height: 4, fill: CREATURE_PART.beeStripe }),
      arms(c, pose),
    ),
    headGroup(
      pose,
      el("path", {
        d: `M-4 ${hy - 10}q-3 -8 -7 -9M4 ${hy - 10}q3 -8 7 -9`,
        stroke: CREATURE_PART.beeStripe,
        strokeWidth: 1.6,
        fill: "none",
        strokeLinecap: "round",
      }),
      el("circle", { cx: -11, cy: hy - 19, r: 2.2, fill: CREATURE_PART.beeStripe }),
      el("circle", { cx: 11, cy: hy - 19, r: 2.2, fill: CREATURE_PART.beeStripe }),
      el("circle", { cx: 0, cy: hy, r: 11.5, fill: c }),
      eyes(0, hy - 1),
      smile(-2.5, hy + 4, 2.5),
      blush(0, hy + 3, 8),
    ),
  )
}

const fallbackCreature = (c: string, pose: CreaturePose): ReactNode =>
  el(
    Fragment,
    null,
    bodyGroup(el("rect", { x: -11, y: -22, width: 22, height: 22, rx: 9, fill: c })),
    headGroup(pose, el("circle", { cx: 0, cy: -31, r: 11, fill: c }), eyes(0, -31)),
  )

const COLOR_MAP: Record<string, string> = CREATURE_COLOR

/** Renders a creature centered at `(0, 0)` inside `<g transform="translate(cx cy)">`. */
export const creature = (
  model: string,
  cx: number,
  cy: number,
  pose: CreaturePose = null,
  typing = false,
): ReactNode => {
  const c = COLOR_MAP[model] ?? CREATURE_COLOR.Ollama
  const d = shade(c, 0.75)
  const l = shade(c, 1.35)

  let inner: ReactNode
  switch (model) {
    case "Claude":
      inner = dog(c, d, pose)
      break
    case "Antigravity":
      inner = alien(c, d, l, pose)
      break
    case "GLM":
      inner = mushroom(c, pose)
      break
    case "DeepSeek":
      inner = penguin(c, pose)
      break
    case "Codex":
      inner = robot(c, d, l, pose)
      break
    case "Kimi":
      inner = cat(c, l, pose)
      break
    case "MiniMax":
      inner = bee(c, pose)
      break
    default:
      inner = fallbackCreature(c, pose)
      break
  }

  return el(
    "g",
    { transform: `translate(${cx} ${cy})` },
    el("g", { className: "cr-gesture" }, inner),
    typing
      ? el(
          "g",
          null,
          el("path", {
            className: "cr-arm cr-arm-left",
            d: "M-9 -18l-7 8",
            stroke: c,
            strokeWidth: 4,
            strokeLinecap: "round",
          }),
          el("path", {
            className: "cr-arm cr-arm-right",
            d: "M9 -18l7 8",
            stroke: c,
            strokeWidth: 4,
            strokeLinecap: "round",
          }),
        )
      : null,
  )
}

export type AgentOptions = {
  id?: string | undefined
  seat?: boolean | undefined
  label?: boolean | undefined
  ldx?: number | undefined
  ldy?: number | undefined
  pose?: CreaturePose | undefined
  dark?: boolean | undefined
  task?: string | undefined
}

/** Places a creature agent with its state floor ring and optional label on the iso scene. */
export const agent = (
  s: Iso,
  x: number,
  y: number,
  name: string,
  model: string,
  state: AgentState,
  opts: AgentOptions = {},
): void => {
  const {
    seat = true,
    label: showLabel = true,
    ldx = 0,
    ldy = 0,
    pose = null,
    dark = false,
    task,
    id,
  } = opts
  const sc = STATE[state].color
  const z = seat ? 0.38 : 0
  const [fx, fy] = s.P(x, y, 0)
  const [cx, rawCy] = s.P(x, y, z)
  const cy = seat ? rawCy : rawCy - 6

  const ring = el("ellipse", {
    className: id ? "cr-ring" : undefined,
    cx: fx,
    cy: fy,
    rx: 17,
    ry: 8.5,
    fill: sc,
    fillOpacity: 0.22,
    stroke: sc,
    strokeWidth: 2.2,
  })
  const body = creature(model, cx, cy, pose, Boolean(id && state === "travaille"))
  const hx = cx
  const hy = cy - 35

  let hash = 0
  for (const char of id ?? "") hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  // Brassage final : des ids voisins (…-07, …-08) donnent sinon des délais quasi égaux.
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b) >>> 0
  hash = (hash ^ (hash >>> 16)) >>> 0
  const content = id
    ? el(
        "g",
        {
          className: `st-${state}`,
          style: {
            "--blink-delay": `${(3 + (hash % 3001) / 1000).toFixed(2)}s`,
            "--gesture-duration": `${(6 + (hash % 8001) / 1000).toFixed(2)}s`,
            "--gesture-delay": `${((hash >>> 8) % 6000) / 1000}s`,
          },
        },
        ring,
        el("g", { key: state, className: "cr-state" }, body),
        state === "attend" || state === "bloque"
          ? el(
              "text",
              {
                className: "cr-question",
                x: cx + 18,
                y: cy - 55,
                fill: sc,
                fontSize: 16,
                fontWeight: 700,
              },
              state === "attend" ? "?" : "!",
            )
          : null,
        state === "fini"
          ? el(
              "text",
              {
                className: "cr-check",
                x: cx + 18,
                y: cy - 48,
                fill: sc,
                fontSize: 16,
                fontWeight: 700,
              },
              "✓",
            )
          : null,
      )
    : el(Fragment, null, ring, body)
  s.add(x + y - 0.05, content, [x - 0.15, y - 0.15, x + 0.15, y + 0.15])
  if (showLabel) {
    label(s, name, state, hx, hy, { ldx, ldy, dark, task })
  }
}
