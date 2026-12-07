import { createElement } from "react"

import { type CreaturePose, agent } from "./creatures"
import { type Iso, createIso } from "./iso"
import type { AgentState } from "./label"
import { PAGE_BG } from "./palette"

export const PLANCHE_MODELS = [
  "Claude",
  "Codex",
  "Antigravity",
  "Kimi",
  "GLM",
  "MiniMax",
  "DeepSeek",
  "Ollama",
] as const

type PlancheRow = {
  pose: CreaturePose
  states: readonly AgentState[]
  seat: boolean
}

const PLANCHE_ROWS: readonly PlancheRow[] = [
  {
    pose: null,
    states: ["travaille", "attend", "repos", "travaille", "attend", "repos", "travaille", "attend"],
    seat: true,
  },
  {
    pose: "armsup",
    states: ["fini", "fini", "fini", "fini", "fini", "fini", "fini", "fini"],
    seat: false,
  },
  {
    pose: "headhand",
    states: ["bloque", "bloque", "bloque", "bloque", "bloque", "bloque", "bloque", "bloque"],
    seat: true,
  },
]

const gridToIso = (px: number, py: number): [number, number] => {
  const u = (px - 548) / 24
  const v = (py - 104) / 12
  return [Math.round(((u + v) / 2) * 100) / 100, Math.round(((v - u) / 2) * 100) / 100]
}

/** Builds the 8 models x 3 poses comparison board matching `planche_creatures.py`. */
export const buildPlancheCreatures = (dark: boolean): Iso => {
  const theme = dark ? "dark" : "light"
  const s = createIso()
  s.base.push(createElement("rect", { x: 0, y: 0, width: 1280, height: 700, fill: PAGE_BG[theme] }))

  PLANCHE_ROWS.forEach((row, rIdx) => {
    PLANCHE_MODELS.forEach((model, cIdx) => {
      const px = 110 + cIdx * 150
      const py = 190 + rIdx * 210
      const [x, y] = gridToIso(px, py)
      const state = row.states[cIdx]!
      const task = rIdx === 0 && cIdx % 2 === 0 ? "Tâche" : undefined
      agent(s, x, y, model, model, state, {
        seat: row.seat,
        pose: row.pose,
        dark,
        task,
      })
    })
  })

  return s
}

/** Builds the standalone `tilt` pose board (TypeScript-only pose, outside Python comparison). */
export const buildPlancheTilt = (dark: boolean): Iso => {
  const theme = dark ? "dark" : "light"
  const s = createIso()
  s.base.push(createElement("rect", { x: 0, y: 0, width: 1280, height: 700, fill: PAGE_BG[theme] }))

  PLANCHE_MODELS.forEach((model, cIdx) => {
    const px = 110 + cIdx * 150
    const py = 350
    const [x, y] = gridToIso(px, py)
    agent(s, x, y, model, model, "attend", {
      seat: true,
      pose: "tilt",
      dark,
      task: "Attend",
    })
  })

  return s
}
