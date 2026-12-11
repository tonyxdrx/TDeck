import { createStore } from "@novadeck/core/store"
import type { TerminalMetadata } from "@novadeck/core/types"
import { render } from "@novadeck/test-kit/render"
import { createElement } from "react"

import { describe, expect, it } from "../test"
import { openCommands } from "../test/commands"
import { WorkspaceServicesContext, type WorkspaceServices } from "./controller/context"
import { GridTerminalFooter } from "./GridTerminalDetails"

const telemetry = {
  entry: () => createStore(undefined),
}

const renderFooter = (
  terminal: TerminalMetadata,
  aiProfiles: readonly { id: string; name: string }[],
) => {
  const { workspace, ui, commands, navigation } = openCommands()
  ui.update((state) => ({
    ...state,
    aiProfiles: aiProfiles.map(({ id, name }) => ({
      id,
      name,
      provider: "ollama" as const,
      model: "kimi",
      url: "http://localhost:11434",
      keyHint: "••••",
    })),
  }))
  const services = {
    backend: { telemetry },
    workspace,
    ui,
    commands,
    navigation,
  } as unknown as WorkspaceServices
  return render(
    createElement(
      WorkspaceServicesContext.Provider,
      { value: services },
      createElement(GridTerminalFooter, { terminal, context: "project/session" }),
    ),
  )
}

const baseTerminal: TerminalMetadata = {
  id: "t1",
  name: "Tâche",
  directory: "/repo",
  command: "",
  state: "running",
  process: "claude",
  agent: { working: true },
  handle: "fox",
}

describe("GridTerminalFooter", () => {
  it("shows the configured profile name and id for a profiled terminal such as ollama-kimi", () => {
    const { container } = renderFooter({ ...baseTerminal, profile: "ollama-kimi" }, [
      { id: "ollama-kimi", name: "Kimi K2" },
    ])
    const footer = container.querySelector("footer")
    expect(footer?.getAttribute("data-agent")).toBe("ollama-kimi")
    expect(footer?.querySelector("span")?.textContent).toBe("Kimi K2")
  })

  it("falls back to the harness shortName when no profile is set", () => {
    const { container } = renderFooter(baseTerminal, [])
    const footer = container.querySelector("footer")
    expect(footer?.getAttribute("data-agent")).toBe("claude")
    expect(footer?.querySelector("span")?.textContent).toBe("Claude")
  })
})
