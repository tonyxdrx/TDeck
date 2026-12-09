import type { Report } from "@novadeck/harness-core/report"
import { loadProbe } from "@novadeck/harness-core/testing/probes"
import { describe, expect, it } from "vitest"

import { statusLine } from "./status-line.js"

const probe = loadProbe(import.meta.dirname, "statusline.probe.json") as {
  payloads: Report["payload"][]
}
const latest = probe.payloads.at(-1)!
const tokensOf = (payload: Report["payload"]) =>
  statusLine({ seq: 1, instance: "7", payload }).find(({ type }) => type === "telemetry-observed")

describe("Antigravity's token counts", () => {
  it("reports the four fields of a completed turn, with the same fingerprint on a redraw", () => {
    const reading = tokensOf(latest)
    expect(reading).toMatchObject({
      usage: { input: 18_671, output: 366, cacheRead: 0, cacheWrite: 0 },
      usageSample: expect.any(String),
    })
    expect(tokensOf(latest)).toEqual(reading)
  })

  it("leaves working or missing counts out, even with context totals", () => {
    expect(tokensOf({ ...latest, agent_state: "tool_use" })).not.toHaveProperty("usage")
    expect(tokensOf(probe.payloads.at(-2)!)).not.toHaveProperty("usage")
    expect(
      tokensOf({ ...latest, context_window: { current_usage: { output_tokens: 2 } } }),
    ).toHaveProperty("usage", { output: 2 })
  })
})
