import { describe, expect, it } from "vitest"

import {
  defaultAdviceThresholds,
  detectOveruse,
  suggestAdvice,
  type AgentTokenSnapshot,
} from "./tokens-advice"

const baseSnapshot: AgentTokenSnapshot = {
  agentId: "a1",
  model: "opus",
  requests: [{ input: 1000, output: 200 }],
}

describe("detectOveruse", () => {
  it("flags all six P8-E overuse cases when thresholds are exceeded", () => {
    const alerts = detectOveruse({
      ...baseSnapshot,
      requests: [
        { input: 120_000, output: 500 },
        { input: 30_000, output: 100 },
      ],
      contextTokens: 120_000,
      requestsPerMinute: 4,
      highRateMinutes: 6,
      contextShare: 0.85,
      cacheRead: 10_000,
      totalInput: 60_000,
      dayUsed: 600_000,
      dailyBudget: 1_000_000,
      dayProgress: 0.3,
    })

    expect(alerts.map((alert) => alert.kind)).toEqual([
      "io-ratio",
      "large-input",
      "loop",
      "context-high",
      "low-cache",
      "budget-pace",
    ])
    expect(alerts.find((alert) => alert.kind === "budget-pace")?.severity).toBe("critical")
  })

  it("ignores missing optional metrics without inventing alerts", () => {
    expect(detectOveruse(baseSnapshot)).toEqual([])
    expect(
      detectOveruse({
        ...baseSnapshot,
        requests: [{ input: 50_000, output: 0 }],
        contextShare: null,
        dailyBudget: null,
      }),
    ).toEqual([])
  })

  it("reads the ratio over every sample together, as one may cover several requests", () => {
    const alerts = detectOveruse({
      ...baseSnapshot,
      requests: [
        { input: 11_000, output: 100 },
        { input: 11_000, output: 100 },
        { input: 20_000, output: 4000 },
      ],
    })
    expect(alerts).toEqual([])
  })

  it("respects custom thresholds", () => {
    const alerts = detectOveruse(
      { ...baseSnapshot, contextTokens: 20_000, requests: [{ input: 20_000, output: 100 }] },
      { ...defaultAdviceThresholds, ioRatio: 150, largeInputTokens: 15_000 },
    )
    expect(alerts.map((alert) => alert.kind)).toEqual(["io-ratio", "large-input"])
  })
})

describe("suggestAdvice", () => {
  it("suggests downgrading model on light tasks with cost savings when prices are known", () => {
    const advice = suggestAdvice(
      {
        ...baseSnapshot,
        model: "opus",
        taskProfile: "summary",
        requests: [{ input: 2000, output: 150 }],
      },
      [
        { model: "opus", estimatedCost: 1.5, currency: "EUR" },
        { model: "sonnet", estimatedCost: 0.3, currency: "EUR" },
      ],
    )

    expect(advice).toHaveLength(1)
    expect(advice[0]).toMatchObject({
      kind: "downgrade-model",
      targetModel: "sonnet",
      saving: { amount: 1.2, currency: "EUR", percent: 80 },
    })
    expect(advice[0]?.saving?.formula).toContain("1.50 €")
  })

  it("leaves saving null when model prices are unknown", () => {
    const advice = suggestAdvice({
      ...baseSnapshot,
      model: "gpt-6.2-sol",
      taskProfile: "research",
    })

    expect(advice[0]).toMatchObject({
      kind: "downgrade-model",
      targetModel: "deepseek-flash",
      saving: null,
    })
  })

  it("suggests upgrading only after repeated failures, /clear on task change, off-peak and avoiding full pages", () => {
    const advice = suggestAdvice({
      ...baseSnapshot,
      model: "sonnet",
      provider: "deepseek",
      taskProfile: "coding",
      taskChanged: true,
      contextShare: 0.9,
      failures: 3,
      bulkBatch: true,
      requests: [{ input: 60_000, output: 500 }],
    })

    expect(advice.map((item) => item.kind)).toEqual([
      "upgrade-model",
      "clear-session",
      "off-peak",
      "avoid-full-pages",
    ])
  })
})
