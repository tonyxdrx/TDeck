import type { BureauRole } from "@novadeck/core/bureau"

import type { QgAgent } from "./scene-qg"
import type { WalkPoint } from "./walker"

export const CAFE_DELAY = 120_000
export const STROLL_DELAY = 20_000
export const MEETING_WINDOW = 2_000
export type TriggerAgent = QgAgent & { role: BureauRole; ledBy: string | null; pool: string }
export type Journey = {
  id: string
  origin: WalkPoint
  destination: WalkPoint
  slide: boolean
  kind: "mission" | "cafe" | "meeting" | "fridge" | "return" | "stroll"
}
type Pending = { id: string; task: string; at: number }
type Trip = {
  kind: "cafe" | "meeting" | "fridge" | "stroll"
  destination: WalkPoint
  phase: "out" | "wait" | "back"
  until?: number
  pool: string
  duration?: number
}
export type TriggerMemory = {
  idle: Record<string, number>
  pending: Pending[]
  trips: Record<string, Trip>
  strollMinute: Record<string, number>
}
export const emptyTriggerMemory = (): TriggerMemory => ({
  idle: {},
  pending: [],
  trips: {},
  strollMinute: {},
})
// scene-qg.ts: shelf, coffeeMachine, garden bench and exterior windows; route to the nearest free cell.
const interests = [
  { x: 6.9, y: 4.6 },
  { x: 7.5, y: 10.8 },
  { x: 2.6, y: 12.2 },
]
const hashStroll = (id: string, minute: number): number => {
  let hash = minute >>> 0
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0
  return Math.imul(hash ^ (hash >>> 16), 0x45d9f3b) >>> 0
}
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
    spontaneous?: boolean
    reducedMotion?: boolean
  } = {},
): { journeys: Journey[]; memory: TriggerMemory } => {
  const state: TriggerMemory = {
    idle: { ...memory.idle },
    pending: [...memory.pending],
    trips: Object.fromEntries(Object.entries(memory.trips).map(([id, trip]) => [id, { ...trip }])),
    strollMinute: { ...memory.strollMinute },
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
  for (const id of Object.keys(state.strollMinute))
    if (!agents.has(id)) delete state.strollMinute[id]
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
      if (a.role === "sous-chef" && a.state === "travaille" && a.task === p.task) {
        delete state.trips[a.id]
        start(a, a, "mission", { x: 13.2 + (options.chefOffset ?? 0), y: 6.6 })
      }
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
      if (
        ((trip.kind === "cafe" && a.state === "travaille") ||
          (trip.kind === "stroll" && (a.state !== "repos" || options.reducedMotion))) &&
        trip.phase !== "back"
      ) {
        start(a, a, "return")
        trip.phase = "back"
      } else if (trip.phase === "out" && positions[a.id]?.done) {
        if (trip.kind === "meeting" || trip.kind === "stroll") {
          trip.phase = "wait"
          trip.until = now + (trip.kind === "meeting" ? 4000 : trip.duration!)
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
        continue
      }
    }
    const minute = Math.floor(now / 60_000)
    if (
      options.spontaneous &&
      !options.reducedMotion &&
      a.state === "repos" &&
      now - (state.idle[a.id] ?? now) > STROLL_DELAY &&
      state.strollMinute[a.id] !== minute &&
      positions[a.id]?.done !== false
    ) {
      // Do not retry the same random draw on each timer tick.
      state.strollMinute[a.id] = minute
      const draw = hashStroll(a.id, minute)
      const walking =
        Object.values(positions).filter((position) => !position.done).length + journeys.length
      if (
        draw % 4 === 0 &&
        walking < 6 &&
        Object.values(state.trips).filter((t) => t.kind === "stroll").length < 2
      ) {
        const choice = (draw >>> 3) % 4
        const destination =
          choice === 3
            ? a.pool === "rech"
              ? { x: 0.08, y: 7.2 }
              : { x: (a.pool === "chef" ? 9.6 : 16.4) + (options.chefOffset ?? 0), y: 0.08 }
            : interests[choice]!
        start(a, destination, "stroll", positions[a.id] ?? a, false)
        state.trips[a.id] = {
          kind: "stroll",
          destination,
          phase: "out",
          pool: a.pool,
          duration: 3000 + (draw % 3001),
        }
      }
    }
  }
  return { journeys, memory: state }
}
