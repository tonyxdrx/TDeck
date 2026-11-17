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
  reserved: readonly Slot[] = [],
): Slot => {
  if (!occupied.has(key(origin))) return origin
  let fallback: Slot | undefined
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
    fallback ??= free[0]
    // Search beyond the closest ring when a rival would be equally close.
    if (rivals.length && !nearLead.length && radius <= (occupied.size + 1) * 2) continue
    const candidates = nearLead.length ? nearLead : free
    const outward = candidates.filter((slot) => distance(slot) > distance(origin))
    const options = outward.length ? outward : candidates
    const chosen = options.toSorted(
      (a, b) =>
        reserved.filter((slot) => distance({ x: b.x - slot.x, y: b.y - slot.y }) === 2).length -
        reserved.filter((slot) => distance({ x: a.x - slot.x, y: a.y - slot.y }) === 2).length,
    )[0]
    if (chosen) return chosen
    if (radius > (occupied.size + 1) * 2 && fallback) return fallback
  }
}

export const bureauPlan = (desks: readonly BureauDesk[]): BureauPlan => {
  const rooms: PlanRoom[] = []
  const occupied = new Set<string>()
  const slots = new Map<string, Slot>()
  const first = desks.find((desk) => desk.role === "chef") ?? desks[0]
  const ordered = first ? [first, ...desks.filter((desk) => desk !== first)] : []
  const reserved: Slot[] = []
  for (const desk of ordered) {
    if (desk.role === "ouvrier" && reserved.length === 0) {
      const leaders = [...slots.values()]
      const candidates = leaders.flatMap((lead) =>
        [
          { x: 2, y: 0 },
          { x: 0, y: 2 },
          { x: -2, y: 0 },
          { x: 0, y: -2 },
        ].map((delta) => ({ x: lead.x + delta.x, y: lead.y + delta.y })),
      )
      const between = candidates.find(
        (slot) =>
          !occupied.has(key(slot)) &&
          leaders.filter((lead) => distance({ x: slot.x - lead.x, y: slot.y - lead.y }) === 2)
            .length >= 2,
      )
      if (between) {
        reserved.push(between)
        occupied.add(key(between))
      }
      while (reserved.length < 3) {
        const slot = nearest(center, occupied)
        reserved.push(slot)
        occupied.add(key(slot))
      }
    }
    const origin = desk === first ? center : (desk.ledBy && slots.get(desk.ledBy)) || center
    const rivals = desk.ledBy
      ? ordered.flatMap((other) => {
          const slot = slots.get(other.terminalId)
          return other.terminalId !== desk.ledBy && other.role === "sous-chef" && slot ? [slot] : []
        })
      : []
    const slot = nearest(origin, occupied, rivals, reserved)
    occupied.add(key(slot))
    slots.set(desk.terminalId, slot)
    rooms.push({ kind: "desk", slot, terminalId: desk.terminalId, tint: desks.indexOf(desk) % 6 })
  }
  for (const slot of reserved) occupied.delete(key(slot))
  const groups = ordered
    .filter((desk) => desk.role !== "ouvrier")
    .map((desk) => ({
      id: desk.terminalId,
      slots: ordered
        .filter(
          (member) =>
            member.terminalId === desk.terminalId ||
            (member.role === "ouvrier" && member.ledBy === desk.terminalId),
        )
        .map((member) => slots.get(member.terminalId)!),
    }))
    .toSorted((a, b) => {
      const left = slots.get(a.id)!
      const right = slots.get(b.id)!
      return Math.atan2(left.y, left.x) - Math.atan2(right.y, right.x)
    })
  const pairs =
    groups.length > 1
      ? groups
          .map((group, index) => [group, groups[(index + 1) % groups.length]!] as const)
          .slice(0, groups.length === 2 ? 1 : undefined)
      : []
  const count = Math.max(3, pairs.length)
  const span =
    Math.max(
      2,
      ...[...slots.values()].map((slot) => Math.max(Math.abs(slot.x), Math.abs(slot.y))),
    ) +
    2 * count
  for (let index = 0; index < count; index++) {
    const pair = pairs[index]
    let slot: Slot
    if (pair) {
      const candidates: Slot[] = []
      for (let x = -span; x <= span; x += 2)
        for (let y = -span; y <= span; y += 2)
          if (!occupied.has(key({ x, y }))) candidates.push({ x, y })
      const score = (candidate: Slot) =>
        pair.reduce(
          (sum, group) =>
            sum +
            Math.min(
              ...group.slots.map((member) =>
                distance({ x: candidate.x - member.x, y: candidate.y - member.y }),
              ),
            ),
          0,
        )
      slot = candidates.toSorted(
        (a, b) => score(a) - score(b) || distance(a) - distance(b) || a.x - b.x || a.y - b.y,
      )[0]!
    } else slot = nearest(center, occupied)
    occupied.add(key(slot))
    rooms.push({ kind: (["salon", "cafe", "reunion"] as const)[index % 3]!, slot })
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
