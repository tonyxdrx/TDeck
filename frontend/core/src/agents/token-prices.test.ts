import { describe, expect, it } from "vitest"

import { convertTokenCost, measuredTokenCost } from "./token-costs"
import type { TokenBucket } from "./token-history"
import {
  estimatedTokenCost,
  hasSubscriptionWindow,
  hourlyTokenEstimate,
  isMinimumCacheCost,
  isOffPeak,
  migrateLegacyTokenPrices,
  priceCurrency,
  priceKey,
  tokenPricesOf,
} from "./token-prices"
import { defaultTokenPrices, effectiveTokenPrice } from "./token-pricing"

const at = (utc: string): number => Date.parse(`2026-12-${utc}Z`)

describe("token tariffs", () => {
  it("recognizes a subscription window even when its reset time is unavailable", () => {
    expect(
      hasSubscriptionWindow({
        context: null,
        model: null,
        effort: null,
        limits: [{ minutes: 300, used: 0.4, resetsAt: null }],
      }),
    ).toBe(true)
    expect(hasSubscriptionWindow({ context: null, model: null, effort: null, limits: [] })).toBe(
      false,
    )
  })
  it("embeds the 45 model/channel pairs and reproduces all three published estimates", () => {
    expect(defaultTokenPrices).toHaveLength(45)
    expect(new Set(defaultTokenPrices.map(({ price }) => priceKey(price))).size).toBe(45)
    for (const { price, expectedHourly } of defaultTokenPrices) {
      for (const level of ["bas", "moyen", "eleve"] as const) {
        const label = `${priceKey(price)} ${level}`
        expect(
          Math.abs(hourlyTokenEstimate(price, level)! - expectedHourly[level]),
          label,
        ).toBeLessThanOrEqual(0.005001)
      }
    }
  })

  it("keeps channels separate, applies an override and restores the original price", () => {
    const model = "kimi-k3"
    const direct = effectiveTokenPrice({ model, channel: "direct" }, [])!
    const ollama = effectiveTokenPrice({ model, channel: "ollama" }, [])!
    expect(direct.cacheWrite).toBe(3)
    expect(ollama.cacheWrite).toBeNull()
    const overrides = tokenPricesOf([{ ...direct, cacheWrite: 5 }, ollama])
    expect(overrides).toHaveLength(2)
    expect(hourlyTokenEstimate(effectiveTokenPrice({ model }, overrides)!, "moyen")).toBeCloseTo(
      hourlyTokenEstimate(direct, "moyen")! + 2,
    )
    expect(effectiveTokenPrice({ model }, [])).toEqual(direct)
  })

  it("resolves Claude display names exactly and keeps pre-catalogue prices in euros", () => {
    const old = tokenPricesOf([{ model: "Opus 5.5", input: 2 }])
    const price = effectiveTokenPrice({ model: "claude-opus-5-5" }, old)!
    expect(priceCurrency(price)).toBe("EUR")
    expect(estimatedTokenCost({ input: 1_000_000 }, price)).toBe(2)
    const migrated = migrateLegacyTokenPrices(old, 1.25)
    expect(migrated).toEqual([{ model: "Opus 5.5", currency: "USD", input: 2.5 }])
    expect(migrateLegacyTokenPrices(migrated, 1.1)).toEqual(migrated)
    expect(effectiveTokenPrice({ model: "Opus 5.51" }, old)).toBeUndefined()
    expect(effectiveTokenPrice({ model: "Opus 5.5" }, [])?.model).toBe("claude-opus-5-5")
  })

  it("charges cache durations separately and distinguishes unbilled and unknown rates", () => {
    const price = effectiveTokenPrice({ model: "Opus 5.5" }, [])!
    const cacheWrite = 1_000_000
    expect(
      estimatedTokenCost({ cacheWrite, cacheWrite1h: 300_000, cacheWrite5m: 700_000 }, price),
    ).toBeCloseTo(5.9)
    expect(estimatedTokenCost({ cacheWrite }, price)).toBe(5)
    expect(isMinimumCacheCost({ cacheWrite }, price)).toBe(true)
    expect(
      isMinimumCacheCost({ cacheWrite, cacheWrite1h: 300_000, cacheWrite5m: 700_000 }, price),
    ).toBe(false)
    expect(estimatedTokenCost({ cacheWrite }, { model: "other", cacheWrite: null })).toBe(0)
    expect(estimatedTokenCost({ cacheWrite }, { model: "other", input: 2 })).toBeUndefined()
  })

  it("uses UTC boundaries and weekends for both providers", () => {
    const model = "deepseek-v4-pro"
    const direct = effectiveTokenPrice({ model }, [])!
    const ollama = effectiveTokenPrice({ model, channel: "ollama" }, [])!
    for (const [time, offPeak] of [
      ["11T00:59", true],
      ["11T01:00", false],
      ["11T04:00", true],
      ["11T06:00", false],
      ["11T10:00", true],
      ["12T03:00", true],
    ] as const)
      expect(isOffPeak(direct, Date.parse(`2026-12-${time}:00Z`)), time).toBe(offPeak)
    for (const [time, offPeak] of [
      ["11T11:59", true],
      ["11T12:00", false],
      ["11T18:00", true],
      ["12T13:00", true],
    ] as const)
      expect(isOffPeak(ollama, Date.parse(`2026-12-${time}:00Z`)), time).toBe(offPeak)
    expect(hourlyTokenEstimate(direct, "moyen", at("11T04:00:00"))).toBe(
      hourlyTokenEstimate(direct, "moyen", at("11T01:00:00"))! / 2,
    )
  })

  it("divides USD by the BCE rate and falls back to the original currency", () => {
    const rate = { date: "2026-12-10", usdPerEuro: 1.25 }
    expect(convertTokenCost({ currency: "USD", amount: 10 }, rate)).toEqual({
      currency: "EUR",
      amount: 8,
    })
    expect(convertTokenCost({ currency: "USD", amount: 10 }, undefined)).toEqual({
      currency: "USD",
      amount: 10,
    })
    expect(convertTokenCost({ currency: "EUR", amount: 10 }, rate)).toEqual({
      currency: "EUR",
      amount: 10,
    })
  })

  it("calculates measured costs at the observation hour and waits 15 minutes for an hourly average", () => {
    const now = new Date(2026, 11, 11, 17).getTime()
    const bucket: TokenBucket = {
      source: "claude",
      at: now - 60 * 60_000,
      firstSample: now - 19 * 60_000,
      lastSample: now - 5 * 60_000,
      usage: { input: 1_000_000, cacheWrite: 1_000_000 },
      billing: { terminal: "a", model: "Opus 5.5", channel: "direct", subscription: true },
    }
    expect(measuredTokenCost([bucket], [], undefined, now)).toEqual({
      amount: 9,
      currency: "USD",
      minimum: true,
      subscription: true,
    })
    expect(
      measuredTokenCost([{ ...bucket, lastSample: now - 4 * 60_000 }], [], undefined, now)?.perHour,
    ).toBe(36)
    expect(
      measuredTokenCost(
        [
          {
            ...bucket,
            billing: { terminal: "a", model: "unknown", channel: "direct", subscription: false },
          },
        ],
        [],
        undefined,
        now,
      ),
    ).toBeUndefined()
  })
})
