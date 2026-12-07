import type { BureauDesk } from "@novadeck/core/bureau"
import type { BureauPlan } from "@novadeck/core/bureau-plan"

import { CREATURE_COLOR } from "./palette"
import type { QgAgent, QgAgentModel, QgAgentState } from "./scene-qg"

export type QgOptions = {
  overflow: { rech: number; page: number; oll: number }
  subtitles: {
    rech: string | undefined
    page: string | undefined
    chef: string | undefined
    oll: string | undefined
  }
}
export type QgData = { agents: readonly QgAgent[]; opts: QgOptions }
const states: Record<BureauDesk["state"], QgAgentState> = {
  working: "travaille",
  waiting: "attend",
  idle: "repos",
  done: "fini",
  error: "bloque",
}
const defaults: Record<BureauDesk["state"], string> = {
  working: "au travail",
  waiting: "attend une réponse",
  idle: "au repos",
  done: "fini",
  error: "bloqué",
}
const modelOf = (ai: string): QgAgentModel => {
  const name = ai.toLowerCase()
  if (name.includes("antigravity") || name === "agy") return "Antigravity"
  return (
    (Object.keys(CREATURE_COLOR) as QgAgentModel[]).find((model) =>
      name.includes(model.toLowerCase()),
    ) ?? "Ollama"
  )
}
const seats = {
  rech: [
    ["quartz", 1.75, 1.4],
    ["aster", 4.55, 1.4],
    ["thorn", 7.25, 1.4],
    ["lumen", 1.65, 4.2],
    ["rech-empty", 4.55, 4.2],
  ],
  page: [
    ["cinder", 19.15, 1.4],
    ["rook", 21.85, 1.4],
    ["egret", 24.45, 1.4],
    ["page-empty-1", 21.85, 4.2],
    ["page-empty-2", 24.45, 4.2],
  ],
  oll: [
    ["kimi", 21.55, 11.2],
    ["mist", 24.25, 11.2],
    ["maxi", 21.55, 13.8],
    ["spark", 24.25, 13.8],
  ],
  chef: [["plume", 13.2, 2.4]],
} as const

export const bureauData = (desks: readonly BureauDesk[], plan: BureauPlan): QgData => {
  const byId = new Map(desks.map((desk) => [desk.terminalId, desk]))
  const ordered = plan.rooms.flatMap((room) => {
    const desk = room.kind === "desk" ? byId.get(room.terminalId) : undefined
    return desk ? [desk] : []
  })
  const chef = ordered.find((desk) => desk.role === "chef")
  const leaders = ordered.filter((desk) => desk.role === "sous-chef")
  const groups: Record<"rech" | "page" | "oll" | "chef", BureauDesk[]> = {
    rech: [],
    page: [],
    oll: [],
    chef: chef ? [chef] : [],
  }
  const solos: BureauDesk[] = []
  for (const desk of ordered) {
    if (desk === chef) continue
    if (desk.role === "ouvrier" && /^(ollama|deepseek)/i.test(desk.ai)) {
      groups.oll.push(desk)
      continue
    }
    if (desk.role === "solo") {
      solos.push(desk)
      continue
    }
    const index = leaders.findIndex(
      (lead) => lead.terminalId === desk.terminalId || lead.terminalId === desk.ledBy,
    )
    groups[index === 1 ? "page" : "rech"].push(desk)
  }
  for (const solo of solos) groups[groups.rech.length < 5 ? "rech" : "page"].push(solo)
  const agents: QgAgent[] = []
  for (const kind of ["chef", "rech", "page", "oll"] as const) {
    const places: readonly (readonly [string, number, number])[] = seats[kind]
    groups[kind].slice(0, places.length).forEach((desk, index) => {
      const [slot, x, y] = places[index]!
      agents.push({
        id: desk.terminalId,
        slot,
        name: desk.handle,
        model: modelOf(desk.ai),
        state: states[desk.state],
        x,
        y,
        ...(desk.bubble !== defaults[desk.state] ? { task: desk.bubble } : {}),
        ...(desk.state === "error" ? { pose: "headhand" as const } : {}),
      })
    })
  }
  return {
    agents,
    opts: {
      overflow: {
        rech: Math.max(0, groups.rech.length - 5),
        page: Math.max(0, groups.page.length - 5),
        oll: Math.max(0, groups.oll.length - 4),
      },
      subtitles: {
        rech: leaders[0] ? modelOf(leaders[0].ai) : undefined,
        page: leaders[1] ? modelOf(leaders[1].ai) : undefined,
        chef: chef ? modelOf(chef.ai) : undefined,
        oll: [...new Set(groups.oll.map((desk) => modelOf(desk.ai)))].join(" · ") || undefined,
      },
    },
  }
}
