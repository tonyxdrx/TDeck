import { useCallback, useEffect, useRef, useState } from "react"

import type { WalkGrid } from "./walk-grid"
import { findWalkPath } from "./walk-path"
import { walkFrame, type WalkFrame, type WalkPoint } from "./walker"

export type WalkingPosition = WalkFrame & { opacity: number }
type ActiveWalk = {
  path: WalkPoint[]
  destination: WalkPoint | undefined
  elapsed: number
  fade: boolean
}

/** For lot 8b: startWalk(agentId, origin, destination, slide) starts a journey. */
export const useWalkers = (grid: WalkGrid, paused: boolean, reducedMotion: boolean) => {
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

  return { positions, startWalk }
}
