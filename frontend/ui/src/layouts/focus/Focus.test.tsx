import type { TerminalMetadata } from "@novadeck/core/types"
import { render } from "@novadeck/test-kit/render"
import { beforeEach, vi } from "vitest"

import { describe, expect, it } from "../../test"
import { Focus } from "./Focus"

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
})

type RunningTerminal = Extract<TerminalMetadata, { state: "running" }>

const makeTerminal = (overrides: Partial<RunningTerminal> = {}): TerminalMetadata => ({
  id: "t-1",
  name: "Import SQL KPI_PAG",
  directory: "/repo",
  command: "",
  process: "claude",
  state: "running",
  ...overrides,
})

describe("Focus", () => {
  it("renders four corner brackets, agent attributes, and selectable agent vignettes", async () => {
    const onSelect = vi.fn<(id: string) => void>()
    const terminals = [
      makeTerminal({
        id: "t-1",
        name: "Import SQL KPI_PAG",
        process: "claude",
        agent: { working: false, attention: { kind: "question", count: 1 } },
      }),
      makeTerminal({
        id: "t-2",
        name: "Tests de l'adaptateur",
        process: "codex",
        agent: { working: false, lastTurn: { outcome: "completed", at: 1 } },
      }),
    ]

    const rendered = await render(
      <Focus
        terminals={terminals}
        displayed="t-1"
        onSelect={onSelect}
        render={(terminal) => <div data-terminal={terminal.id}>{terminal.name}</div>}
      />,
    )

    const root = rendered.container
    expect(root.querySelectorAll(".focus-corner")).toHaveLength(4)
    const frame = root.querySelector(".focus-frame")
    expect(frame?.getAttribute("data-agent")).toBe("claude")
    expect(frame?.getAttribute("data-agent-prefix")).toBe("claude")

    const vignettes = root.querySelectorAll<HTMLButtonElement>(".focus-vignette")
    expect(vignettes).toHaveLength(2)
    expect(vignettes[0]?.getAttribute("aria-pressed")).toBe("true")
    expect(vignettes[0]?.textContent).toContain("attend ta réponse")
    expect(vignettes[1]?.getAttribute("aria-pressed")).toBe("false")
    expect(vignettes[1]?.textContent).toContain("terminé")

    vignettes[1]?.click()
    expect(onSelect).toHaveBeenCalledWith("t-2")
  })

  it("shows the configured profile name on a profiled terminal vignette such as ollama-kimi", async () => {
    const rendered = await render(
      <Focus
        terminals={[
          makeTerminal({
            id: "t-kimi",
            name: "Revue du code",
            process: "claude",
            profile: "ollama-kimi",
            agent: { working: true },
          }),
        ]}
        displayed="t-kimi"
        onSelect={() => {}}
        profileName={(id) => (id === "ollama-kimi" ? "Kimi" : undefined)}
        render={(terminal) => <div data-terminal={terminal.id}>{terminal.name}</div>}
      />,
    )
    const vignette = rendered.container.querySelector(".focus-vignette-name")
    expect(vignette?.textContent).toBe("Kimi")
  })
})
