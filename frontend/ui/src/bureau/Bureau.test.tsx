import type { TerminalRoster, WorkspaceTarget } from "@novadeck/core/types"
import { render } from "@novadeck/test-kit/render"
import { act, createElement } from "react"
import { vi } from "vitest"

import { describe, expect, it } from "../test"
import { Bureau } from "./Bureau"

const target: WorkspaceTarget = {
  projectId: "proj-1",
  workspaceSessionId: "sess-1",
}

const makeTerminal = (
  id: string,
  handle: string,
  opts: {
    process?: string
    profile?: string
    ledBy?: string
    state?: "running" | "idle" | "failed"
    agent?: { working: boolean; attention?: { kind: "question"; count: number } }
  } = {},
) => ({
  id,
  name: `${handle} task`,
  titleSource: { kind: "agent" as const },
  command: opts.process ?? "claude",
  process: opts.process ?? "claude",
  agentRan: true,
  state: opts.state ?? ("running" as const),
  exitCode: null,
  handle,
  ...(opts.profile ? { profile: opts.profile } : {}),
  ...(opts.ledBy ? { ledBy: opts.ledBy } : {}),
  ...(opts.agent ? { agent: opts.agent } : {}),
  items: [],
  activeItem: null,
})

const roster: TerminalRoster = {
  terminals: [
    makeTerminal("t1", "@raven", { process: "claude", agent: { working: true } }),
    makeTerminal("t2", "@crow", {
      process: "codex",
      ledBy: "t1",
      agent: { working: true, attention: { kind: "question", count: 1 } },
    }),
    makeTerminal("t3", "@owl", { process: "agy", ledBy: "t1", state: "idle" }),
    makeTerminal("t4", "@spark", {
      process: "claude",
      profile: "deepseek",
      ledBy: "t3",
      agent: { working: true },
    }),
    makeTerminal("t5", "@kimi", {
      process: "claude",
      profile: "ollama-kimi",
      ledBy: "t2",
      state: "idle",
    }),
    makeTerminal("t6", "@glm", {
      process: "claude",
      profile: "ollama-glm",
      ledBy: "t2",
      state: "failed",
    }),
  ],
  selected: "t1",
} as unknown as TerminalRoster

const openBureau = (
  overrides: {
    speed?: "slow" | "normal" | "fast"
    onSelectTerminal?: (terminalId: string) => void
    onClose?: () => void
  } = {},
): HTMLElement => {
  render(
    createElement(Bureau, {
      open: true,
      speed: overrides.speed ?? "normal",
      roster,
      target,
      rows: [],
      onSelectTerminal: overrides.onSelectTerminal ?? (() => {}),
      onClose: overrides.onClose ?? (() => {}),
    }),
  )
  const overlay = document.querySelector(".bureau-overlay") as HTMLElement
  expect(overlay).not.toBeNull()
  return overlay
}

describe("Bureau", () => {
  it("renders nothing when closed, and no Escape hook then", () => {
    const onClose = vi.fn<() => void>()
    render(
      createElement(Bureau, {
        open: false,
        speed: "normal",
        roster,
        target,
        rows: [],
        onSelectTerminal: () => {},
        onClose,
      }),
    )
    expect(document.querySelector(".bureau-overlay")).toBeNull()
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
    expect(onClose).not.toHaveBeenCalled()
  })

  it("opens a modal dialog with the SVG scene and legend", () => {
    const overlay = openBureau()
    expect(overlay.getAttribute("role")).toBe("dialog")
    expect(overlay.getAttribute("aria-modal")).toBe("true")
    expect(overlay.getAttribute("aria-label")).toBe("Bureau des agents")
    expect(document.querySelector(".bureau-viewport svg")).not.toBeNull()
    expect(document.querySelector(".bureau-cartouche-sub")?.textContent).toContain("6 AGENTS")

    const footer = document.querySelector(".bureau-footer")
    expect(footer?.textContent).toContain("5 états")
    expect(footer?.textContent).toContain("terminal")
  })

  it("shows the real agent names", () => {
    openBureau()
    const scene = document.querySelector(".bureau-viewport svg")!
    for (const handle of ["@raven", "@crow", "@owl", "@spark", "@kimi", "@glm"])
      expect(scene.textContent).toContain(handle)
  })

  it("closes on Escape", () => {
    const onClose = vi.fn<() => void>()
    openBureau({ onClose })
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it("pauses when the tab hides, and resumes", () => {
    const overlay = openBureau()
    expect(overlay.getAttribute("data-paused")).toBe("false")

    const setHidden = (value: boolean): void => {
      Object.defineProperty(document, "hidden", { configurable: true, value })
      act(() => document.dispatchEvent(new Event("visibilitychange")))
    }
    try {
      setHidden(true)
      expect(overlay.getAttribute("data-paused")).toBe("true")
      setHidden(false)
      expect(overlay.getAttribute("data-paused")).toBe("false")
    } finally {
      setHidden(false)
    }
  })
})
