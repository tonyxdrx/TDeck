import type { BureauDesk } from "./bureau"

export type Slot = { readonly x: number; readonly y: number }
export type CommonKind = "salon" | "cafe" | "reunion"
export type PlanRoom =
  | {
      readonly kind: "desk"
      readonly slot: Slot
      readonly terminalId: string
      readonly tint: number
    }
  | { readonly kind: CommonKind; readonly slot: Slot }
export type Corridor = { readonly from: Slot; readonly to: Slot }
export type BureauPlan = {
  readonly rooms: readonly PlanRoom[]
  readonly corridors: readonly Corridor[]
  readonly links: readonly { readonly lead: string; readonly worker: string }[]
  readonly bounds: {
    readonly minX: number
    readonly minY: number
    readonly maxX: number
    readonly maxY: number
  }
}

const key = ({ x, y }: Slot): string => `${x},${y}`
const distance = ({ x, y }: Slot): number => Math.abs(x) + Math.abs(y)
const center: Slot = { x: 0, y: 0 }

// Enumerate each Manhattan ring clockwise from right, then prefer the outward half.
const nearest = (
  origin: Slot,
  occupied: ReadonlySet<string>,
  rivals: readonly Slot[] = [],
): Slot => {
  if (!occupied.has(key(origin))) return origin
  for (let radius = 2; ; radius += 2) {
    const ring: Slot[] = []
    for (let i = 0; i < radius; i += 2) ring.push({ x: origin.x + radius - i, y: origin.y + i })
    for (let i = 0; i < radius; i += 2) ring.push({ x: origin.x - i, y: origin.y + radius - i })
    for (let i = 0; i < radius; i += 2) ring.push({ x: origin.x - radius + i, y: origin.y - i })
    for (let i = 0; i < radius; i += 2) ring.push({ x: origin.x + i, y: origin.y - radius + i })
    const free = ring.filter((slot) => !occupied.has(key(slot)))
    const nearLead = free.filter((slot) =>
      rivals.every((rival) => distance({ x: slot.x - rival.x, y: slot.y - rival.y }) > radius),
    )
    const candidates = nearLead.length ? nearLead : free
    const chosen = candidates.find((slot) => distance(slot) > distance(origin)) ?? candidates[0]
    if (chosen) return chosen
  }
}

export const bureauPlan = (desks: readonly BureauDesk[]): BureauPlan => {
  const rooms: PlanRoom[] = []
  const occupied = new Set<string>()
  const slots = new Map<string, Slot>()
  const first = desks.find((desk) => desk.role === "chef") ?? desks[0]
  const ordered = first ? [first, ...desks.filter((desk) => desk !== first)] : []
  for (const desk of ordered) {
    const origin = desk === first ? center : (desk.ledBy && slots.get(desk.ledBy)) || center
    const rivals = desk.ledBy
      ? ordered.flatMap((other) => {
          const slot = slots.get(other.terminalId)
          return other.terminalId !== desk.ledBy && other.role === "sous-chef" && slot ? [slot] : []
        })
      : []
    const slot = nearest(origin, occupied, rivals)
    occupied.add(key(slot))
    slots.set(desk.terminalId, slot)
    rooms.push({ kind: "desk", slot, terminalId: desk.terminalId, tint: desks.indexOf(desk) % 6 })
  }
  for (const kind of ["salon", "cafe", "reunion"] as const) {
    const slot = nearest(center, occupied)
    occupied.add(key(slot))
    rooms.push({ kind, slot })
  }
  const bounds = {
    minX: Math.min(0, ...rooms.map((room) => room.slot.x)),
    minY: Math.min(0, ...rooms.map((room) => room.slot.y)),
    maxX: Math.max(0, ...rooms.map((room) => room.slot.x)),
    maxY: Math.max(0, ...rooms.map((room) => room.slot.y)),
  }
  const links = desks.flatMap((desk) =>
    desk.ledBy && slots.has(desk.ledBy) ? [{ lead: desk.ledBy, worker: desk.terminalId }] : [],
  )
  const corridors: Corridor[] = []
  const segments = new Set<string>()
  const add = (from: Slot, to: Slot) => {
    if (key(from) === key(to)) return
    const segment = [key(from), key(to)].toSorted().join("|")
    if (!segments.has(segment)) {
      segments.add(segment)
      corridors.push({ from, to })
    }
  }
  add({ x: bounds.minX, y: 0 }, { x: bounds.maxX, y: 0 })
  add({ x: 0, y: bounds.minY }, { x: 0, y: bounds.maxY })
  for (const { lead, worker } of links) {
    const from = slots.get(lead)!
    const to = slots.get(worker)!
    const corner = { x: to.x, y: from.y }
    add(from, corner)
    add(corner, to)
  }
  return { rooms, corridors, links, bounds }
}
