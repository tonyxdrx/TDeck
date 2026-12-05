import type { BureauDesk, BureauState } from "@novadeck/core/bureau"

import type { Cell, Place, WorldLayout } from "./layout"
import { findPath } from "./path"

export type Pose = "walk" | "type" | "wait" | "celebrate" | "rest" | "sit"
export type Walker = {
  readonly terminalId: string
  readonly x: number
  readonly z: number
  readonly facing: number
  readonly path: readonly Cell[]
  readonly place: Place
  readonly pose: Pose
  readonly since: number
}

type Memory = Walker & {
  readonly previousState?: BureauState
  readonly doneAt?: number
  readonly meetingUntil?: number
}

type Options = { readonly reducedMotion: boolean; readonly speed: number }
const same = (a: Cell, b: Cell): boolean => a.x === b.x && a.z === b.z

export const stepWalkers = (
  walkers: readonly Walker[],
  desks: readonly BureauDesk[],
  layout: WorldLayout,
  now: number,
  dt: number,
  options: Options,
): readonly Walker[] => {
  const previous = new Map(walkers.map((walker) => [walker.terminalId, walker as Memory]))
  const byId = new Map(desks.map((desk) => [desk.terminalId, desk]))
  const meetings = new Set<string>()
  for (const desk of desks) {
    const old = previous.get(desk.terminalId)
    const leader = desk.ledBy ? byId.get(desk.ledBy) : undefined
    if (
      desk.role === "ouvrier" &&
      desk.state === "working" &&
      old?.previousState === "idle" &&
      leader?.state === "working"
    ) {
      meetings.add(desk.terminalId)
      meetings.add(leader.terminalId)
    }
  }
  return desks.flatMap((desk, index): Walker[] => {
    const spots = layout.spots.get(desk.terminalId)
    if (!spots) return []
    const old: Memory = previous.get(desk.terminalId) ?? {
      terminalId: desk.terminalId,
      x: spots.desk.x,
      z: spots.desk.z,
      facing: 0,
      path: [],
      place: "desk",
      pose: "rest",
      since: now,
      previousState: desk.state,
    }
    let doneAt = desk.state === "done" && old.previousState === "done" ? old.doneAt : undefined
    const meetingUntil = meetings.has(desk.terminalId) ? now + 4000 : old.meetingUntil
    const inMeeting = desk.state === "working" && meetingUntil !== undefined && now < meetingUntil
    const resting =
      desk.state === "idle" ||
      (desk.state === "done" && doneAt !== undefined && now - doneAt >= 2500)
    const place: Place = inMeeting ? "board" : resting ? (index % 2 ? "cafe" : "salon") : "desk"
    const target = spots[place]
    let x = old.x,
      z = old.z,
      facing = old.facing
    let path = old.path
    if (options.reducedMotion) {
      x = target.x
      z = target.z
      path = []
    } else {
      if (
        old.place !== place ||
        (path.length ? !same(path[path.length - 1]!, target) : !same({ x, z }, target))
      ) {
        const next = path[0]
        const start = next ?? { x, z }
        const route = findPath(layout, start, target)
        path = route.length ? (next ? route : route.slice(1)) : next ? [next] : []
      }
      let remaining = Math.max(0, dt) * Math.max(0, options.speed) * 2.5
      let offset = 0
      while (remaining > 0 && offset < path.length) {
        const next = path[offset]!
        const dx = next.x - x,
          dz = next.z - z
        const distance = Math.hypot(dx, dz)
        if (distance < 1e-9) {
          offset++
          continue
        }
        facing = Math.atan2(dx, dz)
        const step = Math.min(remaining, distance)
        x += (dx / distance) * step
        z += (dz / distance) * step
        remaining -= step
        if (step === distance) offset++
      }
      path = path.slice(offset)
    }
    const arrived = path.length === 0 && same({ x, z }, target)
    if (desk.state === "done" && !resting && arrived && doneAt === undefined) doneAt = now
    const pose: Pose = !arrived
      ? "walk"
      : inMeeting
        ? "type"
        : resting
          ? place === "salon"
            ? "sit"
            : "rest"
          : desk.state === "working"
            ? "type"
            : desk.state === "waiting" || desk.state === "error"
              ? "wait"
              : "celebrate"
    return [
      {
        terminalId: desk.terminalId,
        x,
        z,
        facing,
        path,
        place,
        pose,
        since: old.pose === pose && old.place === place ? old.since : now,
        previousState: desk.state,
        ...(doneAt === undefined ? {} : { doneAt }),
        ...(inMeeting ? { meetingUntil } : {}),
      } as Memory,
    ]
  })
}
