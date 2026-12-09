import type { AgentUsage, TerminalMetadata } from "@novadeck/core/types"
import { render } from "@novadeck/test-kit/render"
import { beforeEach, vi } from "vitest"

import { WorkspaceServicesContext, type WorkspaceServices } from "../../app/controller/context"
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

  it("displays telemetry context percentage when present and em-dash when absent", async () => {
    const terminal = makeTerminal({ id: "t-1" })
    const makeServices = (usage: AgentUsage | undefined): WorkspaceServices =>
      ({
        workspace: {
          subscribe: () => () => {},
          getSnapshot: () => ({
            activeProjectId: "p-1",
            projects: [{ id: "p-1", activeSessionId: "s-1" }],
          }),
        },
        backend: {
          telemetry: {
            entry: () => ({
              subscribe: () => () => {},
              getSnapshot: () => usage,
            }),
          },
        },
      }) as unknown as WorkspaceServices

    const withContext = await render(
      <WorkspaceServicesContext
        value={makeServices({
          model: null,
          effort: null,
          context: { occupied: 68, capacity: 100 },
          limits: [],
        })}
      >
        <Focus
          terminals={[terminal]}
          displayed="t-1"
          onSelect={() => {}}
          render={(t) => <div data-terminal={t.id}>{t.name}</div>}
        />
      </WorkspaceServicesContext>,
    )
    expect(withContext.container.querySelector(".focus-header-telemetry")?.textContent).toBe(
      "contexte 68% · — jetons",
    )

    const withoutContext = await render(
      <WorkspaceServicesContext value={makeServices(undefined)}>
        <Focus
          terminals={[terminal]}
          displayed="t-1"
          onSelect={() => {}}
          render={(t) => <div data-terminal={t.id}>{t.name}</div>}
        />
      </WorkspaceServicesContext>,
    )
    expect(withoutContext.container.querySelector(".focus-header-telemetry")?.textContent).toBe(
      "contexte — · — jetons",
    )
  })
})
