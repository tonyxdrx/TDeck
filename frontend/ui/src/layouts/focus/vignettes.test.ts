import type { TerminalMetadata } from "@novadeck/core/types"
import { describe, expect, it } from "vitest"

import { agentKindOf, agentTitlePrefix, vignetteStatusOf } from "./vignettes"

type RunningTerminal = Extract<TerminalMetadata, { state: "running" }>

const terminal = (overrides: Partial<RunningTerminal> = {}): TerminalMetadata => ({
  id: "t-1",
  name: "Import SQL KPI_PAG",
  directory: "/repo",
  command: "",
  process: "claude",
  state: "running",
  ...overrides,
})

describe("Focus Neon vignettes", () => {
  it("resolves known agent kinds from process or restoredProcess", () => {
    expect(agentKindOf(terminal({ process: "claude" }))).toBe("claude")
    expect(agentKindOf(terminal({ process: "Codex" }))).toBe("codex")
    expect(agentKindOf(terminal({ process: "bash", restoredProcess: "gemini" }))).toBe("gemini")
    expect(agentKindOf(terminal({ process: "pwsh" }))).toBeUndefined()
  })

  it("adds an agent title prefix only when the name does not already start with it", () => {
    expect(agentTitlePrefix(terminal({ name: "Import SQL KPI_PAG" }), "claude")).toBe("claude")
    expect(agentTitlePrefix(terminal({ name: "Claude" }), "claude")).toBeUndefined()
    expect(agentTitlePrefix(terminal({ name: "Shell" }), undefined)).toBeUndefined()
  })

  it("derives status labels from real terminal state", () => {
    expect(
      vignetteStatusOf(
        terminal({
          agent: { working: false, attention: { kind: "question", count: 1 } },
        }),
      ),
    ).toBe("attend ta réponse")
    expect(vignetteStatusOf(terminal({ agent: { working: true } }))).toBe("écrit")
    expect(
      vignetteStatusOf(
        terminal({
          agent: { working: false, lastTurn: { outcome: "completed", at: 1 } },
        }),
      ),
    ).toBe("terminé")
    expect(
      vignetteStatusOf(
        terminal({
          agent: { working: false, lastTurn: { outcome: "failed", at: 1 } },
        }),
      ),
    ).toBe("erreur")
    expect(
      vignetteStatusOf({
        id: "t-exit",
        name: "Exited",
        directory: "/repo",
        command: "",
        process: "claude",
        state: "exited",
        exitCode: 0,
        signal: null,
      }),
    ).toBe("terminé")
  })
})
