import type { AgentUsage } from "@novadeck/core/types"
import { minute } from "@novadeck/core/units"
import { describe, expect, it } from "vitest"

import { noTokenSamples, recordTokenSamples, requestPace } from "./token-samples"

const report = (input: number, output: number, tokenRun = 1): AgentUsage => ({
  program: "claude",
  model: "Opus 5.5",
  effort: null,
  limits: [],
  context: null,
  tokenRun,
  usage: { input, output },
})
const at = (usage: AgentUsage) => ({ "p/s": { t1: usage } })

describe("recordTokenSamples", () => {
  it("reads requests from what totals grew by, never from a total", () => {
    const first = recordTokenSamples(noTokenSamples, at(report(500_000, 2000)), 1000)
    expect(first.get("t1")?.samples).toEqual([])
    const second = recordTokenSamples(first, at(report(501_000, 2300)), 2000)
    expect(second.get("t1")?.samples).toEqual([{ at: 2000, input: 1000, output: 300 }])
  })

  it("counts cache writes as new input, as harnesses differ in where they report it", () => {
    const cached = (cacheWrite: number, output: number): AgentUsage => ({
      ...report(10, output),
      usage: { input: 10, output, cacheRead: cacheWrite * 9, cacheWrite },
    })
    const first = recordTokenSamples(noTokenSamples, at(cached(1000, 10)), 1000)
    const second = recordTokenSamples(first, at(cached(5000, 20)), 2000)
    expect(second.get("t1")?.samples).toEqual([{ at: 2000, input: 4000, output: 10 }])
  })

  it("counts requests only where the harness does, and keeps input read before any output", () => {
    const counted = (input: number, output: number, requests: number): AgentUsage => ({
      ...report(input, output),
      requests,
    })
    const first = recordTokenSamples(noTokenSamples, at(counted(100, 10, 4)), 1000)
    const second = recordTokenSamples(first, at(counted(900, 10, 5)), 2000)
    const third = recordTokenSamples(second, at(counted(900, 60, 5)), 3000)
    expect(third.get("t1")?.samples).toEqual([
      { at: 2000, input: 800, output: 0, requests: 1 },
      { at: 3000, input: 0, output: 50, requests: 0 },
    ])
  })

  it("dates a request counted before its tokens by when it arrived", () => {
    const counted = (requests: number): AgentUsage => ({
      ...report(100, 10),
      tokenSampleAt: 1000,
      requests,
    })
    const first = recordTokenSamples(noTokenSamples, at(counted(1)), 1000)
    const second = recordTokenSamples(first, at(counted(2)), 9000)
    expect(second.get("t1")?.samples).toEqual([{ at: 9000, input: 0, output: 0, requests: 1 }])
  })

  it("starts over on a new session or when totals fall", () => {
    const first = recordTokenSamples(noTokenSamples, at(report(100, 10)), 1000)
    const second = recordTokenSamples(first, at(report(200, 20)), 2000)
    expect(recordTokenSamples(second, at(report(900, 90, 2)), 3000).get("t1")?.samples).toEqual([])
    expect(recordTokenSamples(second, at(report(50, 5)), 3000).get("t1")?.samples).toEqual([])
  })
})

describe("requestPace", () => {
  const now = 100 * minute
  const every = (seconds: number, minutes: number) =>
    Array.from({ length: (minutes * 60) / seconds }, (_, index) => ({
      at: now - index * seconds * 1000,
      input: 10,
      output: 10,
      requests: 1,
    }))

  it("counts the minutes in a row at the pace, up to now", () => {
    expect(requestPace(every(15, 6), now, 3)).toEqual({ perMinute: 4, minutes: 6 })
    expect(requestPace(every(60, 6), now, 3)).toBeUndefined()
    expect(requestPace([], now, 3)).toBeUndefined()
    const uncounted = every(5, 6).map(({ requests: _requests, ...sample }) => sample)
    expect(requestPace(uncounted, now, 3)).toBeUndefined()
  })
})
