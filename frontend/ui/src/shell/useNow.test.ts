import { renderHook } from "@novadeck/test-kit/render"
import { act } from "react"
import { vi } from "vitest"

import { describe, expect, it } from "../test"
import { useNow } from "./useNow"

describe("the shared quota clock", () => {
  it("ticks once for all listeners and stops when the last one leaves", () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] })
    vi.setSystemTime(20_000)
    const first = renderHook(() => useNow(1000), undefined)
    const second = renderHook(() => useNow(1000), undefined)
    try {
      expect(vi.getTimerCount()).toBe(1)
      expect(first.result.current).toBe(20_000)
      act(() => {
        vi.advanceTimersByTime(1000)
      })
      expect(first.result.current).toBe(21_000)
      expect(second.result.current).toBe(21_000)
      first.unmount()
      expect(vi.getTimerCount()).toBe(1)
      second.unmount()
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      first.unmount()
      second.unmount()
      vi.useRealTimers()
    }
  })
})
