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

  it("opens a modal dialog with the fixed sky, legend, and help line", () => {
    const overlay = openBureau()
    expect(overlay.getAttribute("role")).toBe("dialog")
    expect(overlay.getAttribute("aria-modal")).toBe("true")
    expect(overlay.getAttribute("aria-label")).toBe("Bureau des agents")

    const sky = document.querySelector(".bureau-sky")
    expect(sky?.getAttribute("aria-hidden")).toBe("true")
    expect(document.querySelectorAll(".bureau-cloud").length).toBe(4)

    const footer = document.querySelector(".bureau-footer")
    expect(footer?.textContent).toContain("5 états")
    expect(footer?.textContent).toContain("Travaille")
    expect(footer?.textContent).toContain("terminal")
  })

  it("renders the 6-agent team with 3 common rooms between them", () => {
    openBureau()
    expect(document.querySelectorAll("[data-bureau-desk]").length).toBe(6)
    expect(document.querySelectorAll("[data-common]").length).toBe(3)

    const commons = [...document.querySelectorAll("[data-common]")].map((room) =>
      room.getAttribute("data-common"),
    )
    expect([...commons].toSorted()).toStrictEqual(["cafe", "reunion", "salon"])
  })

  it("gives every desk its state, a distinct tint, and a readable label", () => {
    openBureau()

    const states = [...document.querySelectorAll("[data-bureau-desk]")].map((room) =>
      room.getAttribute("data-state"),
    )
    expect([...states].toSorted()).toStrictEqual(
      ["error", "idle", "idle", "waiting", "working", "working"].toSorted(),
    )

    // One light colour per room: each desk gets its own tint out of 6.
    const tints = [...document.querySelectorAll("[data-bureau-desk]")].map((room) =>
      room.getAttribute("data-tint"),
    )
    expect(new Set(tints).size).toBe(6)
    expect(tints.every((tint) => tint !== null && Number(tint) >= 0 && Number(tint) < 6)).toBe(true)

    const spark = document.querySelector('[data-bureau-desk="t4"]') as HTMLButtonElement
    expect(spark.getAttribute("aria-label")).toContain("@spark (deepseek, Ouvrier)")
    expect(spark.getAttribute("aria-label")).toContain("Travaille")

    const raven = document.querySelector('[data-bureau-desk="t1"]')
    expect(raven?.getAttribute("aria-label")).toContain("@raven (claude, Chef)")

    const roles = [...document.querySelectorAll(".bureau-role-tag")]
      .map((tag) => tag.textContent)
      .toSorted()
    expect(roles).toStrictEqual(["Chef", "Sous-chef", "Sous-chef"])

    const pills = [...document.querySelectorAll(".bureau-label-pill")].map(
      (pill) => pill.textContent,
    )
    expect(pills).toContain("@spark DeepSeek")
    expect(pills).toContain("@owl Antigravity")
    expect(pills).toContain("@kimi Kimi")
    expect(pills).toContain("@glm GLM")
    expect(pills).toContain("Salon")
    expect(pills).toContain("Coin café")
    expect(pills).toContain("Salle de réunion")
  })

  it("bubbles follow the 5 states: waiting before an answer, error blocked", () => {
    openBureau()
    // "@crow" runs with a reported question: waits on the person, icon "!".
    const crow = document.querySelector('[data-bureau-desk="t2"]')
    expect(crow?.getAttribute("data-state")).toBe("waiting")
    expect(crow?.querySelector(".bureau-bubble")?.textContent).toContain("!")
    expect(crow?.getAttribute("title")).toBe("@crow task")

    // "@glm" failed on its own: blocked, icon "×".
    const glm = document.querySelector('[data-bureau-desk="t6"]')
    expect(glm?.getAttribute("data-state")).toBe("error")
    expect(glm?.querySelector(".bureau-bubble")?.textContent).toContain("×")
  })

  it("draws corridors, lead-worker links, and benches along them", () => {
    openBureau()
    expect(document.querySelectorAll(".bureau-corridor-line").length).toBeGreaterThan(0)
    expect(document.querySelectorAll(".bureau-link-trench").length).toBeGreaterThan(0)
    expect(document.querySelectorAll(".bureau-corridor-bench").length).toBeGreaterThan(0)
  })

  it("sizes the island from the plan, and keeps corridors inside the slab", () => {
    openBureau()
    const island = document.querySelector(".bureau-island") as HTMLElement
    expect(island.style.width).toMatch(/px$/)
    expect(island.style.height).toMatch(/px$/)
    expect(island.querySelector(".bureau-slab")).not.toBeNull()
  })

  it("zooms in and out and restores the fitted scale", () => {
    openBureau()
    const island = document.querySelector(".bureau-island") as HTMLElement
    const original = island.style.transform
    const button = (label: string) =>
      document.querySelector(`[aria-label="${label}"]`) as HTMLButtonElement
    act(() => button("Agrandir le zoom").click())
    expect(island.style.transform).not.toBe(original)
    act(() => button("Ajuster le zoom").click())
    expect(island.style.transform).toBe(original)
    act(() => button("Réduire le zoom").click())
    expect(island.style.transform).not.toBe(original)
    act(() => button("Ajuster le zoom").click())
    expect(island.style.transform).toBe(original)
  })

  it("handles selection and closes on Escape", () => {
    const onSelectTerminal = vi.fn<(terminalId: string) => void>()
    const onClose = vi.fn<() => void>()
    openBureau({ speed: "fast", onSelectTerminal, onClose })
    expect(
      (document.querySelector(".bureau-overlay") as HTMLElement).getAttribute("data-speed"),
    ).toBe("fast")

    const sparkBtn = document.querySelector('[data-bureau-desk="t4"]') as HTMLButtonElement
    sparkBtn.click()
    expect(onSelectTerminal).toHaveBeenCalledWith("t4")

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it("pauses the animation when the tab hides, and resumes it", () => {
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
