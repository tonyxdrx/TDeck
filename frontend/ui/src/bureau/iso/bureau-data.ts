import type { BureauDesk } from "@novadeck/core/bureau"
import type { BureauPlan } from "@novadeck/core/bureau-plan"

import { createIso, type BBox } from "./iso"
import { CREATURE_COLOR } from "./palette"
import type { QgAgent, QgAgentModel, QgAgentState } from "./scene-qg"

export type QgOptions = {
  overflow: { rech: number; page: number; oll: number }
  extraCols?: { rech: number; page: number; oll: number }
  extraRooms?: readonly {
    x: number
    extraCols: number
    color: "rech" | "page" | "reun" | "cafe" | "oll"
    subtitle: string
  }[]
  subtitles: {
    rech: string | undefined
    page: string | undefined
    chef: string | undefined
    oll: string | undefined
  }
  labelBounds?: BBox
  walkAgents?: Readonly<
    Record<string, { role: BureauDesk["role"]; ledBy: string | null; pool: string }>
  >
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

const intersects = (a: BBox, b: BBox): boolean =>
  a[0] <= b[2] + 1 && b[0] <= a[2] + 1 && a[1] <= b[3] + 1 && b[1] <= a[3] + 1

const placeLabels = (agents: QgAgent[], opts: QgOptions): BBox | undefined => {
  const iso = createIso()
  const cols = opts.extraCols!
  const rechWidth = cols.rech * 2.6
  const pageWidth = cols.page * 2.6
  const roomsWidth = (opts.extraRooms ?? []).reduce((n, r) => n + 10.2 + r.extraCols * 2.6, 0)
  const signs: [number, number, string, string?][] = [
    [2 + rechWidth / 2, 6.1, "PÔLE RECHERCHE", opts.subtitles.rech ?? "Antigravity"],
    [13.2 + rechWidth, 6.1, "BUREAU DU CHEF", opts.subtitles.chef ?? "Claude"],
    [24.6 + rechWidth + pageWidth, 6.1, "PÔLE PAGE", opts.subtitles.page ?? "Codex"],
    [10.4, 16.6, "CAFÉ · SALON"],
    [17.4 + rechWidth, 14.2, "RÉUNION"],
    [
      23.2 + rechWidth + pageWidth + roomsWidth + cols.oll * 2.6,
      17.2,
      "PÔLE OLLAMA",
      opts.subtitles.oll ?? "Kimi · GLM · MiniMax · DeepSeek",
    ],
    [1.8, 14.4, "JARDIN"],
    ...(opts.extraRooms ?? []).map((r): [number, number, string, string] => [
      r.x + 7 + r.extraCols * 2.6,
      6.1,
      "PÔLE",
      r.subtitle,
    ]),
  ]
  const placed: BBox[] = signs.map(([x, y, title, sub]) => {
    const [px, py] = iso.P(x, y)
    const width = title.length * 7.6 + 28 + (sub ? sub.length * 6.2 + 10 : 0)
    return [px - width / 2, py - 13, px + width / 2, py + 13]
  })
  for (const [index, a] of agents.entries()) {
    const [x, y] = iso.P(a.x, a.y, a.seat === false ? 0 : 0.38)
    const centerY = y - (a.seat === false ? 6 : 0) - 65
    const nameWidth = a.name.length * 7.4 + 36
    const taskWidth = a.task ? a.task.length * 5.9 + 16 : 0
    const boxesAt = (dy: number): BBox[] => {
      const ly = centerY + dy
      return [
        [x - nameWidth / 2, ly - 11, x + nameWidth / 2, ly + 11],
        ...(a.task ? [[x - taskWidth / 2, ly - 36, x + taskWidth / 2, ly - 17] as BBox] : []),
      ]
    }
    let dy = 0
    for (let step = 0; ; step++) {
      dy = step === 0 ? 0 : Math.ceil(step / 2) * 24 * ((step + index) % 2 ? 1 : -1)
      const boxes = boxesAt(dy)
      if (boxes.every((box) => box[1] >= 1 && placed.every((other) => !intersects(box, other)))) {
        placed.push(...boxes)
        break
      }
    }
    if (dy) agents[index] = { ...a, ldy: dy }
  }
  if (!placed.length) return undefined
  return [
    Math.min(...placed.map((b) => b[0])) - 2,
    Math.min(...placed.map((b) => b[1])) - 2,
    Math.max(...placed.map((b) => b[2])) + 2,
    Math.max(...placed.map((b) => b[3])) + 2,
  ]
}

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
  const extraGroups = leaders.slice(2).map((): BureauDesk[] => [])
  const extraColors = ["rech", "page", "reun", "cafe", "oll"] as const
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
    if (index >= 2) extraGroups[index - 2]!.push(desk)
    else groups[index === 1 ? "page" : "rech"].push(desk)
  }
  for (const solo of solos) groups[groups.rech.length < 5 ? "rech" : "page"].push(solo)
  const agents: QgAgent[] = []
  const extraCols = {
    rech: Math.ceil(Math.max(0, groups.rech.length - 5) / 2),
    page: Math.ceil(Math.max(0, groups.page.length - 5) / 2),
    oll: Math.ceil(Math.max(0, groups.oll.length - 4) / 2),
  }
  let roomX = 27.8 + (extraCols.rech + extraCols.page) * 2.6
  const extraRooms = extraGroups.map((members, index) => {
    const cols = Math.ceil(Math.max(0, members.length - 5) / 2)
    const result = {
      x: roomX,
      extraCols: cols,
      color: extraColors[index % extraColors.length]!,
      subtitle: modelOf(leaders[index + 2]!.ai),
    }
    roomX += 10.2 + cols * 2.6
    return result
  })
  const roomsWidth = roomX - 27.8 - (extraCols.rech + extraCols.page) * 2.6
  for (const kind of ["chef", "rech", "page", "oll"] as const) {
    const places: readonly (readonly [string, number, number])[] = seats[kind]
    groups[kind].forEach((desk, index) => {
      const base = places[index]
      const extraIndex = index - places.length
      const slot = base?.[0] ?? `${kind}-extra-${extraIndex}`
      const x =
        base?.[1] ??
        (kind === "rech" ? 9.85 : kind === "page" ? 27.05 : 26.85) +
          Math.floor(extraIndex / 2) * 2.6
      const y =
        base?.[2] ?? (kind === "oll" ? 11.2 + (extraIndex % 2) * 2.6 : 1.4 + (extraIndex % 2) * 2.8)
      const shift =
        kind === "chef" || kind === "page"
          ? extraCols.rech * 2.6
          : kind === "oll"
            ? (extraCols.rech + extraCols.page) * 2.6 + roomsWidth
            : 0
      agents.push({
        id: desk.terminalId,
        slot,
        name: desk.handle,
        model: modelOf(desk.ai),
        state: states[desk.state],
        x: x + shift,
        y,
        ...(desk.bubble !== defaults[desk.state] ? { task: desk.bubble } : {}),
        ...(desk.state === "error" ? { pose: "headhand" as const } : {}),
      })
    })
  }
  extraGroups.forEach((members, groupIndex) => {
    const room = extraRooms[groupIndex]!
    members.forEach((desk, index) => {
      const base = seats.page[index]
      const extraIndex = index - seats.page.length
      const x = base ? room.x + base[1] - 17.6 : room.x + 9.45 + Math.floor(extraIndex / 2) * 2.6
      const y = base ? base[2] : 1.4 + (extraIndex % 2) * 2.8
      agents.push({
        id: desk.terminalId,
        slot: `extra-room-${groupIndex}-${index}`,
        name: desk.handle,
        model: modelOf(desk.ai),
        state: states[desk.state],
        x,
        y,
        ...(desk.bubble !== defaults[desk.state] ? { task: desk.bubble } : {}),
        ...(desk.state === "error" ? { pose: "headhand" as const } : {}),
      })
    })
  })
  const opts: QgOptions = {
    overflow: {
      rech: 0,
      page: 0,
      oll: 0,
    },
    extraCols,
    extraRooms,
    walkAgents: Object.fromEntries(
      agents.map((a) => {
        const desk = byId.get(a.id)!
        const pool =
          (Object.keys(groups) as (keyof typeof groups)[]).find((key) =>
            groups[key].includes(desk),
          ) ?? `extra-${extraGroups.findIndex((group) => group.includes(desk))}`
        return [a.id, { role: desk.role, ledBy: desk.ledBy, pool }]
      }),
    ),
    subtitles: {
      rech: leaders[0] ? modelOf(leaders[0].ai) : undefined,
      page: leaders[1] ? modelOf(leaders[1].ai) : undefined,
      chef: chef ? modelOf(chef.ai) : undefined,
      oll: [...new Set(groups.oll.map((desk) => modelOf(desk.ai)))].join(" · ") || undefined,
    },
  }
  const labelBounds = placeLabels(agents, opts)
  return {
    agents,
    opts: { ...opts, ...(labelBounds ? { labelBounds } : {}) },
  }
}
