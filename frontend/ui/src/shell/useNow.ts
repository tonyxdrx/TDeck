import { useSyncExternalStore } from "react"

const clock = (interval: 1000) => {
  const listeners = new Set<() => void>()
  let now = Date.now()
  let timer: ReturnType<typeof setInterval> | undefined
  const tick = (): void => {
    now = Date.now()
    for (const listener of listeners) listener()
  }
  return {
    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      if (timer === undefined) {
        timer = setInterval(tick, interval)
        tick()
      }
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) {
          clearInterval(timer)
          timer = undefined
        }
      }
    },
    getSnapshot: () => now,
  }
}

const clocks = { 1000: clock(1000) }

export const useNow = (interval: 1000): number => {
  const { subscribe, getSnapshot } = clocks[interval]
  return useSyncExternalStore(subscribe, getSnapshot)
}
