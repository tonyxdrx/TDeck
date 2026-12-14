import type { AgentAccount, UsageWindow } from "@novadeck/core/agents/account-usage"
import { describe, expect, it } from "vitest"

import { distributeCharge, type ChargeCandidate } from "./charge"
import { historyKey, type QuotaHistory } from "./quota-history"

const candidates: ChargeCandidate[] = [
  { agent: "claude", capable: true, available: true },
  { agent: "codex", capable: true, available: true },
  { agent: "agy", capable: true, available: true },
]
const window = (used: number, resetsAt: number, minutes = 300): UsageWindow => ({
  key: String(minutes),
  name: "limite",
  label: "limite",
  minutes,
  used,
  resetsAt,
})
const account = (
  program: string,
  fiveHours: UsageWindow,
  ...other: UsageWindow[]
): AgentAccount => ({
  kind: "windows",
  program,
  name: program,
  windows: [fiveHours, ...other],
  busiest: fiveHours,
})
const now = 1_000_000

describe("répartition de charge", () => {
  it("propose le quota qui se réinitialise en premier parmi les outils capables", () => {
    const accounts = [
      account("claude", window(0.1, now + 9000)),
      account("codex", window(0.4, now + 4000)),
      account("agy", window(0.9, now + 1000)),
    ]
    const result = distributeCharge(
      candidates,
      accounts,
      new Map(),
      [{ agent: "codex" }],
      now,
      1000,
    )
    expect(result.proposed).toBe("codex")
    expect(result.rows.map(({ terminals, inactive }) => [terminals, inactive])).toEqual([
      [0, true],
      [1, false],
      [0, true],
    ])
  })

  it("respecte capacité et disponibilité et ne fabrique pas un quota ou un compteur", () => {
    const result = distributeCharge(
      [
        { agent: "claude", capable: false, available: true },
        { agent: "codex", capable: true, available: false },
        { agent: "agy", capable: true, available: true },
      ],
      [account("claude", window(0.1, now + 1000)), account("codex", window(0.1, now + 1000))],
      new Map(),
      undefined,
      now,
      100,
    )
    expect(result.proposed).toBeNull()
    expect(result.rows[2]).toMatchObject({ quota: null, terminals: null, inactive: false })
  })

  it("écarte une projection pleine avant la fin et un quota hebdomadaire plein", () => {
    const five = window(0.6, now + 10000)
    const points: QuotaHistory = new Map([
      [
        historyKey("claude", five),
        [
          { at: now - 200, used: 0.4 },
          { at: now - 100, used: 0.5 },
          { at: now, used: 0.6 },
        ],
      ],
    ])
    const accounts = [
      account("claude", five),
      account("codex", window(0.2, now + 9000), window(1, now + 100000, 10080)),
      account("agy", window(0.3, now + 9500)),
    ]
    expect(distributeCharge(candidates, accounts, points, [], now, 500).proposed).toBe("agy")
  })

  it("départage par la semaine puis le nombre de terminaux quand les quotas sont identiques", () => {
    const accounts = [
      account("claude", window(0.2, now + 5000), window(0.4, now + 9000, 10080)),
      account("codex", window(0.2, now + 5000), window(0.2, now + 9000, 10080)),
      account("agy", window(0.2, now + 5000), window(0.2, now + 9000, 10080)),
    ]
    expect(
      distributeCharge(candidates, accounts, new Map(), [{ agent: "codex" }], now, 100).proposed,
    ).toBe("agy")
  })
})
