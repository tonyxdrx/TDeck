import type { TokenBucket } from "@novadeck/core/agents/token-history"
import { render } from "@novadeck/test-kit/render"
import { describe, expect, it, vi } from "vitest"

import { ProfileTokenCost } from "./ProfileTokenCost"

const state = vi.hoisted(() => ({ buckets: [] as TokenBucket[] }))
vi.mock("./controller/context", () => ({
  useUiState: (select: (state: unknown) => unknown) => select({ preferences: {} }),
}))
vi.mock("./QuotaUsageProvider", () => ({
  useAutomaticExchangeRate: () => undefined,
  useTokenHistory: () => state.buckets,
}))
vi.mock("../shell/useNow", () => ({ useNow: () => Date.now() }))

const profile = { id: "ollama", provider: "ollama" as const, model: "glm-5.3-flash" }

describe("profile cost", () => {
  it.each([false, true])("marks estimates for subscription=%s", (subscription) => {
    state.buckets = []
    render(<ProfileTokenCost profile={{ ...profile, subscription }} />)
    expect(document.body.textContent?.includes("équivalent API")).toBe(subscription)
    expect(document.body.textContent).toContain("estimation")
  })

  it.each([false, true])("marks measured costs for subscription=%s", (subscription) => {
    state.buckets = [
      {
        at: Date.now(),
        source: "profile/ollama",
        usage: { input: 1000 },
        billing: { terminal: "a", model: profile.model, channel: "ollama", subscription: false },
      },
    ]
    render(<ProfileTokenCost profile={{ ...profile, subscription }} />)
    expect(document.body.textContent?.includes("équivalent API")).toBe(subscription)
    expect(document.body.textContent).toContain("mesuré")
  })
})
