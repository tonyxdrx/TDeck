import { useCallback, useEffect, useRef, useState } from "react"

import type { WalkGrid } from "./walk-grid"
import { findWalkPath } from "./walk-path"
import { emptyTriggerMemory, walkTriggers, type TriggerAgent } from "./walk-triggers"
import { walkFrame, type WalkFrame, type WalkPoint } from "./walker"

export type WalkingPosition = WalkFrame & { opacity: number }
export type Walkers = {
  positions: Record<string, WalkingPosition>
  startWalk: (id: string, origin: WalkPoint, destination: WalkPoint, slide?: boolean) => boolean
  retain: (ids: ReadonlySet<string>) => void
}
type ActiveWalk = {
  path: WalkPoint[]
  destination: WalkPoint | undefined
  elapsed: number
  fade: boolean
}

/** For lot 8b: startWalk(agentId, origin, destination, slide) starts a journey. */
export const useWalkers = (grid: WalkGrid, paused: boolean, reducedMotion: boolean): Walkers => {
  const active = useRef(new Map<string, ActiveWalk>())
  const [positions, setPositions] = useState<Record<string, WalkingPosition>>({})
  const [generation, setGeneration] = useState(0)
  const startWalk = useCallback(
    (id: string, origin: WalkPoint, destination: WalkPoint, slide = false): boolean => {
      const path = findWalkPath(grid, origin, destination)
      if (!path) return false
      const end = slide ? destination : path[path.length - 1]!
      if (reducedMotion) {
        active.current.delete(id)
        setPositions((prev) => ({ ...prev, [id]: { ...walkFrame([end], 0), opacity: 1 } }))
        return true
      }
      const fade =
        !active.current.has(id) && [...active.current.values()].filter((w) => !w.fade).length >= 6
      setPositions((prev) => ({
        ...prev,
        [id]: { ...walkFrame([origin], 0), done: false, opacity: 1 },
      }))
      active.current.set(id, {
        path,
        destination: slide ? destination : undefined,
        elapsed: 0,
        fade,
      })
      setGeneration((value) => value + 1)
      return true
    },
    [grid, reducedMotion],
  )

  const retain = useCallback((ids: ReadonlySet<string>) => {
    for (const id of active.current.keys()) if (!ids.has(id)) active.current.delete(id)
    setPositions((previous) => {
      const entries = Object.entries(previous).filter(([id]) => ids.has(id))
      return entries.length === Object.keys(previous).length
        ? previous
        : Object.fromEntries(entries)
    })
  }, [])

  useEffect(() => {
    if (!generation || active.current.size === 0) return
    if (reducedMotion) {
      const completed: Record<string, WalkingPosition> = {}
      for (const [id, walk] of active.current) {
        const end = walk.destination ?? walk.path[walk.path.length - 1]!
        completed[id] = { ...walkFrame([end], 0), opacity: 1 }
      }
      active.current.clear()
      queueMicrotask(() => setPositions((prev) => ({ ...prev, ...completed })))
      return
    }
    if (paused) return
    let frame = 0
    let last: number | undefined
    const tick = (now: number) => {
      if (last !== undefined) {
        const delta = Math.max(0, now - last) / 1000
        const next: Record<string, WalkingPosition> = {}
        for (const [id, walk] of active.current) {
          walk.elapsed += delta
          const current = walk.fade
            ? walkFrame(
                [
                  walk.elapsed >= 0.2
                    ? (walk.destination ?? walk.path[walk.path.length - 1]!)
                    : walk.path[0]!,
                ],
                0,
              )
            : walkFrame(walk.path, walk.elapsed, walk.destination)
          const done = walk.fade ? walk.elapsed >= 0.2 : current.done
          next[id] = { ...current, done, opacity: walk.fade && !done ? 1 - walk.elapsed / 0.2 : 1 }
          if (done) active.current.delete(id)
        }
        setPositions((prev) => ({ ...prev, ...next }))
      }
      last = now
      if (active.current.size) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [paused, reducedMotion, generation])

  return { positions, startWalk, retain }
}

export const useWalkTriggers = (
  agents: readonly TriggerAgent[],
  walkers: Walkers,
  paused: boolean,
  chefOffset: number,
  cafeDelay?: number,
  reducedMotion = false,
) => {
  const previous = useRef<readonly TriggerAgent[]>([])
  const memory = useRef(emptyTriggerMemory())
  const failed = useRef(new Set<string>())
  const latest = useRef({ agents, walkers, paused, chefOffset, cafeDelay, reducedMotion })
  useEffect(() => {
    latest.current = { agents, walkers, paused, chefOffset, cafeDelay, reducedMotion }
  }, [agents, walkers, paused, chefOffset, cafeDelay, reducedMotion])
  useEffect(() => {
    latest.current.walkers.retain(new Set(agents.map((agent) => agent.id)))
    const tick = () => {
      const {
        agents: current,
        walkers: motion,
        paused: isPaused,
        chefOffset: offset,
        cafeDelay: delay,
        reducedMotion: reduced,
      } = latest.current
      if (isPaused) return
      const result = walkTriggers(previous.current, current, Date.now(), memory.current, {
        positions: motion.positions,
        chefOffset: offset,
        spontaneous: true,
        reducedMotion: reduced,
        ...(delay === undefined ? {} : { cafeDelay: delay }),
      })
      previous.current = current
      memory.current = result.memory
      for (const journey of result.journeys) {
        if (!motion.startWalk(journey.id, journey.origin, journey.destination, journey.slide)) {
          delete memory.current.trips[journey.id]
          if (import.meta.env.DEV && !failed.current.has(journey.id)) {
            console.warn("Bureau : trajet introuvable", journey)
            failed.current.add(journey.id)
          }
        } else failed.current.delete(journey.id)
      }
    }
    tick()
    const timer = setInterval(tick, 200)
    return () => clearInterval(timer)
  }, [agents])
}
