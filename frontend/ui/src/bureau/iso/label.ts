import { Fragment, createElement, type ReactNode } from "react"

import type { Iso } from "./iso"
import { DECOR, LABEL, STATE } from "./palette"

export type AgentState = keyof typeof STATE

/** Renders the 10px state icon centered at `(x, y)` scaled by `s`. */
export const icon = (
  state: AgentState,
  x: number,
  y: number,
  s = 1.0,
  col: string = DECOR.whiteShort,
): ReactNode => {
  const k = s
  switch (state) {
    case "travaille":
      return createElement(
        "g",
        { stroke: col, strokeWidth: 1.4, fill: "none", strokeLinecap: "round" },
        createElement("rect", {
          x: x - 5 * k,
          y: y - 3.5 * k,
          width: 10 * k,
          height: 7 * k,
          rx: 1.2,
        }),
        createElement("path", {
          d: `M${x - 3 * k} ${y - 1 * k}h0M${x} ${y - 1 * k}h0M${x + 3 * k} ${y - 1 * k}h0M${x - 2.5 * k} ${y + 1.6 * k}h${5 * k}`,
        }),
      )
    case "attend":
      return createElement(
        "g",
        { stroke: col, strokeWidth: 1.4, fill: "none", strokeLinejoin: "round" },
        createElement("path", {
          d: `M${x - 3.5 * k} ${y - 4.5 * k}h${7 * k}M${x - 3.5 * k} ${y + 4.5 * k}h${7 * k}M${x - 2.8 * k} ${y - 4.5 * k}L${x + 2.8 * k} ${y + 4.5 * k}M${x + 2.8 * k} ${y - 4.5 * k}L${x - 2.8 * k} ${y + 4.5 * k}`,
        }),
      )
    case "repos":
      return createElement(
        "g",
        { stroke: col, strokeWidth: 1.4, fill: "none", strokeLinecap: "round" },
        createElement("path", {
          d: `M${x - 4.5 * k} ${y - 2 * k}h${7 * k}v${3 * k}a${3.5 * k} ${3 * k} 0 0 1 -${7 * k} 0z`,
        }),
        createElement("path", {
          d: `M${x + 2.5 * k} ${y - 1 * k}h1.2a1.4 1.4 0 0 1 0 2.8h-1.2`,
        }),
        createElement("path", {
          d: `M${x - 2 * k} ${y - 4.5 * k}v1M${x} ${y - 5 * k}v1.5`,
        }),
      )
    case "fini":
      return createElement("path", {
        d: `M${x - 4 * k} ${y}l${2.8 * k} ${2.8 * k}l${5.2 * k} -${5.6 * k}`,
        stroke: col,
        strokeWidth: 1.8,
        fill: "none",
        strokeLinecap: "round",
        strokeLinejoin: "round",
      })
    case "bloque":
      return createElement("path", {
        d: `M${x - 3.5 * k} ${y - 3.5 * k}l${7 * k} ${7 * k}M${x + 3.5 * k} ${y - 3.5 * k}l-${7 * k} ${7 * k}`,
        stroke: col,
        strokeWidth: 1.8,
        strokeLinecap: "round",
      })
  }
}

export type LabelOptions = {
  ldx?: number | undefined
  ldy?: number | undefined
  dark?: boolean | undefined
  task?: string | undefined
}

/** Appends an agent name pill (and optional task badge) to `s.over`. */
export const label = (
  s: Iso,
  name: string,
  state: AgentState,
  hx: number,
  hy: number,
  opts: LabelOptions = {},
): void => {
  const { ldx = 0, ldy = 0, dark = false, task } = opts
  const sc = STATE[state].color
  const lx = hx + ldx
  const ly = hy - 30 + ldy
  const w = name.length * 7.4 + 36
  const pal = dark ? LABEL.dark : LABEL.light

  const leader =
    ldx !== 0 || ldy !== 0
      ? createElement("path", {
          d: `M${hx} ${hy - 12}L${lx} ${ly + 11}`,
          stroke: pal.muted,
          strokeWidth: 1,
          strokeOpacity: 0.7,
        })
      : null

  const pill = createElement(
    "g",
    null,
    createElement("rect", {
      x: lx - w / 2,
      y: ly - 11,
      width: w,
      height: 22,
      rx: 11,
      fill: pal.bg,
      stroke: pal.border,
    }),
    createElement("circle", {
      className: "cr-status-dot",
      cx: lx - w / 2 + 11,
      cy: ly,
      r: 8,
      fill: sc,
    }),
    icon(state, lx - w / 2 + 11, ly, 0.85),
    createElement(
      "text",
      {
        x: lx - w / 2 + 24,
        y: ly + 4,
        fontSize: 11.5,
        fontWeight: 700,
        fill: pal.fg,
      },
      name,
    ),
  )

  let taskBadge: ReactNode = null
  if (task) {
    const tw = task.length * 5.9 + 16
    taskBadge = createElement(
      "g",
      null,
      createElement("rect", {
        x: lx - tw / 2,
        y: ly - 36,
        width: tw,
        height: 19,
        rx: 5,
        fill: sc,
      }),
      createElement(
        "text",
        {
          x: lx,
          y: ly - 23,
          fontSize: 10.5,
          fontWeight: 600,
          fill: DECOR.whiteShort,
          textAnchor: "middle",
        },
        task,
      ),
    )
  }

  s.over.push(createElement(Fragment, null, leader, pill, taskBadge))
}
