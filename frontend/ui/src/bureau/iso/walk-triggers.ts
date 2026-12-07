import type { BureauRole } from "@novadeck/core/bureau"

import type { QgAgent } from "./scene-qg"
import type { WalkPoint } from "./walker"

export const CAFE_DELAY = 120_000
export const MEETING_WINDOW = 2_000
export type TriggerAgent = QgAgent & { role: BureauRole; ledBy: string | null; pool: string }
export type Journey = {
  id: string
  origin: WalkPoint
  destination: WalkPoint
  slide: boolean
  kind: "mission" | "cafe" | "meeting" | "fridge" | "return"
}
type Pending = { id: string; task: string; at: number }
type Trip = {
  kind: "cafe" | "meeting" | "fridge"
  destination: WalkPoint
  phase: "out" | "wait" | "back"
  until?: number
  pool: string
}
export type TriggerMemory = {
  idle: Record<string, number>
  pending: Pending[]
  trips: Record<string, Trip>
}
export const emptyTriggerMemory = (): TriggerMemory => ({ idle: {}, pending: [], trips: {} })
const cafe = [
  { x: 9.2, y: 13.9 },
  { x: 12.6, y: 15.6 },
]
const meeting = [
  { x: 16.4, y: 11 },
  { x: 17.4, y: 11 },
  { x: 18.4, y: 11 },
  { x: 16.4, y: 13 },
  { x: 17.4, y: 13 },
  { x: 18.4, y: 13 },
]
// Tasks are display bubbles, potentially unrelated to a mission and truncated to 60 characters.
export const walkTriggers = (
  previous: readonly TriggerAgent[],
  next: readonly TriggerAgent[],
  now: number,
  memory: TriggerMemory,
  options: {
    cafeDelay?: number
    positions?: Readonly<Record<string, WalkPoint & { done: boolean }>>
    chefOffset?: number
  } = {},
): { journeys: Journey[]; memory: TriggerMemory } => {
  const state: TriggerMemory = {
    idle: { ...memory.idle },
    pending: [...memory.pending],
    trips: Object.fromEntries(Object.entries(memory.trips).map(([id, trip]) => [id, { ...trip }])),
  }
  const journeys: Journey[] = []
  const old = new Map(previous.map((a) => [a.id, a]))
  const agents = new Map(next.map((a) => [a.id, a]))
  const positions = options.positions ?? {}
  const start = (
    a: TriggerAgent,
    destination: WalkPoint,
    kind: Journey["kind"],
    origin: WalkPoint = positions[a.id] ?? a,
    slide = true,
  ) =>
    journeys.push({
      id: a.id,
      origin: { x: origin.x, y: origin.y },
      destination: { x: destination.x, y: destination.y },
      slide,
      kind,
    })
  for (const id of Object.keys(state.trips)) if (!agents.has(id)) delete state.trips[id]
  for (const id of Object.keys(state.idle)) if (!agents.has(id)) delete state.idle[id]
  state.pending = state.pending.filter((p) => agents.has(p.id))
  for (const a of next) {
    const before = old.get(a.id)
    if (a.state === "repos") {
      if (before?.state !== "repos" || state.idle[a.id] === undefined) state.idle[a.id] = now
    } else delete state.idle[a.id]
    if (
      a.task?.trim() &&
      a.state === "travaille" &&
      (a.role === "chef" || a.role === "sous-chef") &&
      a.task !== before?.task
    ) {
      state.pending = state.pending.filter((p) => p.id !== a.id)
      state.pending.push({ id: a.id, task: a.task, at: now })
    }
  }
  state.pending = state.pending.filter((p) => {
    const agent = agents.get(p.id)
    return agent?.state === "travaille" && agent.task === p.task
  })
  for (const p of state.pending) {
    if (!state.pending.includes(p)) continue
    const a = agents.get(p.id)!
    const partner = state.pending.find((q) => {
      const b = agents.get(q.id)
      return (
        q.id !== p.id &&
        q.task === p.task &&
        Math.abs(q.at - p.at) < MEETING_WINDOW &&
        ((a.role === "chef" && b?.role === "sous-chef" && b.ledBy === a.id) ||
          (a.role === "sous-chef" && b?.role === "chef" && a.ledBy === b.id))
      )
    })
    if (!partner) continue
    const b = agents.get(partner.id)!
    const occupied = new Set(
      Object.values(state.trips)
        .filter((t) => t.kind === "meeting")
        .map((t) => `${t.destination.x},${t.destination.y}`),
    )
    const available = meeting
      .map((v) => ({ x: v.x + (options.chefOffset ?? 0), y: v.y }))
      .filter((v) => !occupied.has(`${v.x},${v.y}`))
    if (available.length < 2) continue
    for (const person of [a, b]) {
      const point = available.shift()!
      start(person, point, "meeting")
      state.trips[person.id] = {
        kind: "meeting",
        destination: point,
        phase: "out",
        pool: person.pool,
      }
    }
    state.pending = state.pending.filter((q) => q !== p && q !== partner)
  }
  for (const p of state.pending)
    if (now - p.at >= MEETING_WINDOW) {
      const a = agents.get(p.id)!
      if (a.role === "sous-chef" && a.state === "travaille" && a.task === p.task)
        start(a, a, "mission", { x: 13.2 + (options.chefOffset ?? 0), y: 6.6 })
      state.pending = state.pending.filter((q) => q !== p)
    }
  for (const a of next) {
    const before = old.get(a.id)
    const trip = state.trips[a.id]
    if (journeys.some((journey) => journey.id === a.id)) continue
    if (
      before &&
      before.state !== "fini" &&
      a.state === "fini" &&
      !Object.values(state.trips).some((t) => t.kind === "fridge" && t.pool === a.pool)
    ) {
      const destination = { x: 10.3, y: 10.6 }
      start(a, destination, "fridge", positions[a.id] ?? a, false)
      state.trips[a.id] = { kind: "fridge", destination, phase: "out", pool: a.pool }
      continue
    }
    if (trip) {
      if (trip.kind === "cafe" && trip.phase !== "back" && a.state === "travaille") {
        start(a, a, "return")
        trip.phase = "back"
      } else if (trip.phase === "out" && positions[a.id]?.done) {
        if (trip.kind === "meeting") {
          trip.phase = "wait"
          trip.until = now + 4000
        } else if (trip.kind === "fridge") {
          start(a, a, "return")
          trip.phase = "back"
        }
      } else if (trip.phase === "wait" && now >= (trip.until ?? Infinity)) {
        start(a, a, "return")
        trip.phase = "back"
      } else if (trip.phase === "back" && positions[a.id]?.done) delete state.trips[a.id]
      continue
    }
    if (
      a.state === "repos" &&
      now - (state.idle[a.id] ?? now) > (options.cafeDelay ?? CAFE_DELAY)
    ) {
      const used = new Set(
        Object.values(state.trips)
          .filter((t) => t.kind === "cafe")
          .map((t) => `${t.destination.x},${t.destination.y}`),
      )
      const destination = cafe.find((p) => !used.has(`${p.x},${p.y}`))
      if (destination) {
        start(a, destination, "cafe")
        state.trips[a.id] = { kind: "cafe", destination, phase: "out", pool: a.pool }
      }
    }
  }
  return { journeys, memory: state }
}
