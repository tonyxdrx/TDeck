import { renderHook } from "@novadeck/test-kit/render"
import { act } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { useWalkers, useWalkTriggers } from "./useWalkers"

const grid = { width: 4, height: 4, blocked: new Uint8Array(16) }
afterEach(() => vi.restoreAllMocks())
describe("useWalkers", () => {
  it("does not request animation at rest and reduced motion lands immediately", () => {
    const raf = vi.spyOn(window, "requestAnimationFrame")
    const { result, unmount } = renderHook(() => useWalkers(grid, false, true), null)
    expect(raf).not.toHaveBeenCalled()
    act(() => {
      result.current.startWalk("one", { x: 0, y: 0 }, { x: 0.4, y: 0.4 }, true)
    })
    expect(result.current.positions.one?.x).toBe(0.4)
    expect(raf).not.toHaveBeenCalled()
    unmount()
  })
  it("does not schedule while paused", () => {
    const raf = vi.spyOn(window, "requestAnimationFrame")
    const { result, unmount } = renderHook(() => useWalkers(grid, true, false), null)
    act(() => {
      result.current.startWalk("one", { x: 0, y: 0 }, { x: 0.4, y: 0.4 })
    })
    expect(raf).not.toHaveBeenCalled()
    unmount()
  })
})
it("fades the seventh concurrent walker", () => {
  let callback: FrameRequestCallback | undefined
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((fn) => {
    callback = fn
    return 1
  })
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {})
  const { result, unmount } = renderHook(() => useWalkers(grid, false, false), null)
  act(() => {
    for (let i = 0; i < 7; i++)
      result.current.startWalk(String(i), { x: 0, y: 0 }, { x: 0.6, y: 0.6 })
  })
  act(() => callback?.(0))
  act(() => callback?.(100))
  expect(result.current.positions["6"]?.opacity).toBeCloseTo(0.5)
  expect(result.current.positions["0"]?.opacity).toBe(1)
  unmount()
})

it("warns once in development if a cafe route cannot start", () => {
  vi.useFakeTimers()
  vi.setSystemTime(0)
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
  const startWalk = vi.fn<ReturnType<typeof useWalkers>["startWalk"]>().mockReturnValue(false)
  const agents = [
    {
      id: "one",
      name: "one",
      model: "Codex" as const,
      state: "repos" as const,
      role: "ouvrier" as const,
      ledBy: null,
      pool: "rech",
      x: 1,
      y: 1,
    },
  ]
  const walkers = {
    positions: {},
    startWalk,
    retain: vi.fn<ReturnType<typeof useWalkers>["retain"]>(),
  }
  const { unmount } = renderHook(() => useWalkTriggers(agents, walkers, false, 0), null)
  vi.setSystemTime(121_000)
  act(() => vi.advanceTimersByTime(600))
  expect(startWalk).toHaveBeenCalled()
  expect(warn).toHaveBeenCalledOnce()
  unmount()
  vi.useRealTimers()
})
