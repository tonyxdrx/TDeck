import { createTelemetryStore, setUsage } from "@novadeck/core/agents/telemetry"
import { createStore } from "@novadeck/core/store"
import { workspaceFixture } from "@novadeck/core/testing"
import type { AgentUsage } from "@novadeck/core/types"
import { afterEach, describe, expect, it } from "vitest"

import { createTokenHistory } from "./token-history-store"

afterEach(() => localStorage.clear())

const setup = () => {
  const workspace = workspaceFixture()
  const project = workspace.projects[0]!
  const session = project.history[0]!
  const terminal = session.state.roster.terminals[0]!
  const telemetry = createTelemetryStore()
  const report = (input: number, profile?: string) => {
    const reading: AgentUsage = {
      usage: { input },
      context: null,
      limits: [],
      model: null,
      effort: null,
      program: "claude",
      tokenRun: 1,
      ...(profile && { profile }),
    }
    telemetry.update((held) => setUsage(held, `${project.id}/${session.id}`, terminal.id, reading))
  }
  return { telemetry, workspace: createStore(workspace), report }
}

describe("local token history", () => {
  it("opens with no older buckets and reloads the history without adding its baseline again", async () => {
    const { workspace, telemetry, report } = setup()
    report(10)
    const history = createTokenHistory(false)
    const stop = history.start(telemetry, workspace)
    expect(history.store.getSnapshot()).toEqual([])
    report(40)
    await expect.poll(() => history.store.getSnapshot().at(-1)?.usage).toEqual({ input: 30 })
    stop()
    const restored = createTokenHistory(false)
    expect(restored.store.getSnapshot()).toEqual(history.store.getSnapshot())
    const close = restored.start(telemetry, workspace)
    report(55)
    await expect.poll(() => restored.store.getSnapshot().at(-1)?.usage).toEqual({ input: 45 })
    close()
  })

  it("keeps a debug rehearsal in memory", () => {
    const { workspace, telemetry, report } = setup()
    const history = createTokenHistory(true)
    const stop = history.start(telemetry, workspace)
    report(30)
    expect(history.store.getSnapshot().at(-1)?.usage).toEqual({ input: 30 })
    expect(createTokenHistory(false).store.getSnapshot()).toEqual([])
    stop()
  })

  it("records the configured subscription on profile token costs", () => {
    const { workspace, telemetry, report } = setup()
    const profiles = [
      {
        id: "ollama",
        name: "Ollama",
        provider: "ollama" as const,
        url: "https://ollama.com",
        model: "glm-5.3-flash",
        keyHint: null,
        subscription: true,
      },
    ]
    const history = createTokenHistory(true)
    const stop = history.start(telemetry, workspace, () => profiles)
    report(30, "ollama")
    expect(history.store.getSnapshot().at(-1)?.billing?.subscription).toBe(true)
    profiles[0]!.subscription = false
    report(60, "ollama")
    expect(history.store.getSnapshot().at(-1)?.billing?.subscription).toBe(false)
    stop()
  })
})
