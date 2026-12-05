import type { TerminalRoster, WorkspaceTarget } from "@novadeck/core/types"
import { render } from "@novadeck/test-kit/render"
import { act, createElement } from "react"
import { vi } from "vitest"

import { describe, expect, it } from "../test"
import { Bureau } from "./Bureau"

// WebGL does not run in jsdom: a stand-in scene places every agent at one point and
// answers a click with @spark, so the labels, the selection and the zoom can be checked.
const engine = vi.hoisted(() => ({ zooms: [] as number[], disposed: 0 }))
vi.mock("./world/scene", () => ({
  createScene: async () => ({
    update: () => {},
    resize: () => {},
    setTheme: () => {},
    setZoom: (zoom: number) => void engine.zooms.push(zoom),
    project: () => ({ x: 40, y: 60 }),
    pick: () => "t4",
    animating: false,
    render: () => {},
    dispose: () => void (engine.disposed += 1),
  }),
}))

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

  it("opens a modal dialog with the 3D world, the legend and the help line", () => {
    const overlay = openBureau()
    expect(overlay.getAttribute("role")).toBe("dialog")
    expect(overlay.getAttribute("aria-modal")).toBe("true")
    expect(overlay.getAttribute("aria-label")).toBe("Bureau des agents")
    expect(document.querySelector(".bureau-world-canvas")).not.toBeNull()
    expect(document.querySelector(".bureau-cartouche-sub")?.textContent).toContain("6 AGENTS")

    const footer = document.querySelector(".bureau-footer")
    expect(footer?.textContent).toContain("5 états")
    expect(footer?.textContent).toContain("terminal")
  })

  it("labels every agent once the engine loads, with its handle, AI and state", async () => {
    openBureau()
    await vi.waitFor(() => expect(document.querySelectorAll("[data-bureau-desk]").length).toBe(6))

    const spark = document.querySelector('[data-bureau-desk="t4"]') as HTMLButtonElement
    expect(spark.getAttribute("data-state")).toBe("working")
    expect(spark.getAttribute("aria-label")).toContain("@spark (DeepSeek) — Travaille")
    expect(spark.style.transform).toBe("translate(40px, 60px)")

    const names = [...document.querySelectorAll(".bureau-tag-name")].map((name) => name.textContent)
    expect(names).toContain("@owl Antigravity")
    expect(names).toContain("@kimi Kimi")
    expect(names).toContain("@glm GLM")
  })

  it("shows a bubble for each state but rest: ! when waiting, × when blocked", async () => {
    openBureau()
    await vi.waitFor(() => expect(document.querySelectorAll("[data-bureau-desk]").length).toBe(6))

    const crow = document.querySelector('[data-bureau-desk="t2"]')
    expect(crow?.getAttribute("data-state")).toBe("waiting")
    expect(crow?.querySelector(".bureau-tag-bubble")?.textContent).toContain("!")

    const glm = document.querySelector('[data-bureau-desk="t6"]')
    expect(glm?.getAttribute("data-state")).toBe("error")
    expect(glm?.querySelector(".bureau-tag-bubble")?.textContent).toContain("×")

    const owl = document.querySelector('[data-bureau-desk="t3"]')
    expect(owl?.getAttribute("data-state")).toBe("idle")
    expect(owl?.querySelector(".bureau-tag-bubble")).toBeNull()
  })

  it("opens the terminal from a label or a click on the scene", async () => {
    const onSelectTerminal = vi.fn<(terminalId: string) => void>()
    openBureau({ onSelectTerminal })
    await vi.waitFor(() => expect(document.querySelector('[data-bureau-desk="t1"]')).not.toBeNull())

    act(() => (document.querySelector('[data-bureau-desk="t1"]') as HTMLButtonElement).click())
    expect(onSelectTerminal).toHaveBeenLastCalledWith("t1")

    act(() => (document.querySelector(".bureau-world-canvas") as HTMLCanvasElement).click())
    expect(onSelectTerminal).toHaveBeenLastCalledWith("t4")
  })

  it("zooms in and out and restores the fitted view", async () => {
    engine.zooms.length = 0
    openBureau()
    await vi.waitFor(() => expect(engine.zooms).toContain(1))
    const button = (label: string) =>
      document.querySelector(`[aria-label="${label}"]`) as HTMLButtonElement
    act(() => button("Agrandir le zoom").click())
    expect(engine.zooms.at(-1)).toBe(1.25)
    act(() => button("Ajuster le zoom").click())
    expect(engine.zooms.at(-1)).toBe(1)
    act(() => button("Réduire le zoom").click())
    expect(engine.zooms.at(-1)).toBe(0.8)
  })

  it("closes on Escape and frees the scene when it closes", async () => {
    const onClose = vi.fn<() => void>()
    const before = engine.disposed
    const { unmount } = render(
      createElement(Bureau, {
        open: true,
        speed: "fast",
        roster,
        target,
        rows: [],
        onSelectTerminal: () => {},
        onClose,
      }),
    )
    await vi.waitFor(() => expect(document.querySelector("[data-bureau-desk]")).not.toBeNull())
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
    expect(onClose).toHaveBeenCalledTimes(1)
    unmount()
    expect(engine.disposed).toBe(before + 1)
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
