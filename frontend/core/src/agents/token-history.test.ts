import { describe, expect, it } from "vitest"

import { day, hour } from "../units"
import { emptyTokenHistory, recordTokens, tokensInPeriod } from "./token-history"
import { estimatedTokenCost } from "./token-prices"

const now = 40 * day + 13 * hour

describe("hourly token history", () => {
  it("adds only new counts, across each terminal, hour and profile", () => {
    const reading = { id: "one", source: "claude", at: now - hour, usage: { input: 20 } }
    const first = recordTokens(emptyTokenHistory, [reading], now - hour)
    const next = recordTokens(
      first,
      [
        { ...reading, at: now, usage: { input: 25, cacheWrite: 5 } },
        { id: "two", source: "claude", at: now, usage: { output: 4 } },
        { id: "three", source: "profile/deepseek", at: now, usage: { cacheRead: 7 } },
      ],
      now,
    )
    expect(next.buckets).toEqual([
      { at: now - hour, source: "claude", usage: { input: 20 } },
      { at: now, source: "claude", usage: { input: 5, cacheWrite: 5, output: 4 } },
      { at: now, source: "profile/deepseek", usage: { cacheRead: 7 } },
    ])
    expect(recordTokens(next, [reading], now)).toBe(next)
  })

  it("starts from an existing report and counts the first report of a new shell in full", () => {
    const reading = { id: "one", source: "codex", run: 1, at: now - hour, usage: { input: 20 } }
    const first = recordTokens(emptyTokenHistory, [reading], now - hour, true)
    expect(first.buckets).toEqual([])
    expect(recordTokens(first, [{ ...reading, run: 2, at: now }], now).buckets).toEqual([
      { source: "codex", at: now, usage: { input: 20 } },
    ])
  })

  it("keeps measured zeroes, missing fields and cumulative resets distinct", () => {
    const reading = { id: "one", source: "agy", at: now - hour, usage: { input: 25, output: 3 } }
    const first = recordTokens(emptyTokenHistory, [reading], now - hour)
    const next = recordTokens(
      first,
      [{ ...reading, at: now, usage: { input: 4, output: 3, cacheRead: 0 } }],
      now,
    )
    expect(next.buckets.at(-1)?.usage).toEqual({ input: 4, output: 3, cacheRead: 0 })
  })

  it("keeps 720 hours and groups the longer periods into daily columns", () => {
    const reading = { id: "a", source: "claude", usage: { output: 1 } }
    const ages = [0, hour, day, 6 * day, 8 * day, 30 * day - hour, 30 * day]
    const history = recordTokens(
      emptyTokenHistory,
      ages.toReversed().map((age) => ({
        ...reading,
        id: String(age),
        at: now - age,
      })),
      now,
    )
    expect(history.buckets).toHaveLength(6)
    const recent = tokensInPeriod(history.buckets, now, 1)
    expect(recent.columns).toHaveLength(24)
    expect(recent.totals.get("claude")).toEqual({ output: 2 })
    const week = tokensInPeriod(history.buckets, now, 7)
    expect(week.columns).toHaveLength(7)
    expect(week.totals.get("claude")).toEqual({ output: 4 })
    const month = tokensInPeriod(history.buckets, now, 30)
    expect(month.columns).toHaveLength(30)
    expect(month.totals.get("claude")).toEqual({ output: 6 })
  })
})

describe("estimated token cost", () => {
  it("requires prices for the reported usage and prices cache reads and writes independently", () => {
    const usage = { input: 100_000, cacheRead: 300_000, cacheWrite: 50_000 }
    expect(estimatedTokenCost(usage, undefined)).toBeUndefined()
    expect(estimatedTokenCost(usage, { model: "agent", input: 2 })).toBeUndefined()
    expect(
      estimatedTokenCost(usage, { model: "agent", input: 2, cacheRead: 1, cacheWrite: 4 }),
    ).toBeCloseTo(0.7)
  })
})
