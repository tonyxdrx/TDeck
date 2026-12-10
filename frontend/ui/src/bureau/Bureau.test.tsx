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

  it("opens the SVG scene without a footer or visible legend", () => {
    const overlay = openBureau()
    expect(overlay.getAttribute("role")).toBe("dialog")
    expect(overlay.getAttribute("aria-modal")).toBe("true")
    expect(overlay.getAttribute("aria-label")).toBe("Bureau des agents")
    expect(document.querySelector(".bureau-viewport svg")).not.toBeNull()
    expect(document.querySelector(".bureau-cartouche-sub")?.textContent).toContain("6 AGENTS")

    expect(overlay.querySelector("footer")).toBeNull()
    const help = overlay.querySelector('[aria-label="Aide du Bureau"]')!
    expect(help.getAttribute("aria-expanded")).toBe("false")
    expect(document.getElementById(help.getAttribute("aria-controls")!)?.hidden).toBe(true)
  })

  it("shows all five states on demand and returns focus when the help closes", () => {
    const overlay = openBureau()
    const help = overlay.querySelector<HTMLButtonElement>('[aria-label="Aide du Bureau"]')!
    const legend = document.getElementById(help.getAttribute("aria-controls")!)!
    act(() => help.click())
    expect(help.getAttribute("aria-expanded")).toBe("true")
    expect(legend.hidden).toBe(false)
    expect([...legend.querySelectorAll("li")].map((item) => item.textContent)).toEqual([
      "⌨Travaille",
      "⌛Attend l'utilisateur",
      "☕Repos",
      "✓A fini",
      "×Bloqué / Erreur",
    ])
    expect(legend.textContent).toContain(
      "Clique sur un personnage ou sa salle pour ouvrir son terminal.",
    )
    act(() => legend.click())
    expect(legend.hidden).toBe(false)
    act(() => help.click())
    expect(legend.hidden).toBe(true)
    expect(document.activeElement).toBe(help)
    act(() => help.click())
    act(() =>
      overlay
        .querySelector('svg [aria-label^="@raven, "]')!
        .dispatchEvent(new MouseEvent("click", { bubbles: true })),
    )
    expect(legend.hidden).toBe(true)
    expect(document.activeElement).toBe(help)
  })

  it("closes the help on the first Escape and the Bureau on the second", () => {
    const onClose = vi.fn<() => void>()
    const overlay = openBureau({ onClose })
    const help = overlay.querySelector<HTMLButtonElement>('[aria-label="Aide du Bureau"]')!
    const room = overlay.querySelector('[aria-label="Pôle Recherche"][role="button"]')!
    act(() => room.dispatchEvent(new MouseEvent("click", { bubbles: true })))
    act(() => help.click())
    act(() => help.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })))
    expect(help.getAttribute("aria-expanded")).toBe("false")
    expect(document.activeElement).toBe(help)
    expect(onClose).not.toHaveBeenCalled()
    act(() =>
      document.activeElement?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      ),
    )
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it("shows the real agent names", () => {
    openBureau()
    const scene = document.querySelector(".bureau-viewport svg")!
    for (const handle of ["@raven", "@crow", "@owl", "@spark", "@kimi", "@glm"])
      expect(scene.textContent).toContain(handle)
  })

  it("route chaque clic, Entrée et ligne de pôle vers le terminal correspondant", () => {
    const select = vi.fn<(id: string) => void>()
    const close = vi.fn<() => void>()
    const overlay = openBureau({ onSelectTerminal: select, onClose: close })
    const expected = new Map([
      ["@raven", "t1"],
      ["@crow", "t2"],
      ["@owl", "t3"],
      ["@spark", "t4"],
      ["@kimi", "t5"],
      ["@glm", "t6"],
    ])
    const click = (element: Element) =>
      act(() => element.dispatchEvent(new MouseEvent("click", { bubbles: true })))
    for (const [name, id] of expected) {
      const element = overlay.querySelector(`[aria-label^="${name}, "][role="button"]`)!
      expect(element).not.toBeNull()
      click(element)
      expect(select).toHaveBeenLastCalledWith(id)
      act(() =>
        element.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })),
      )
      expect(select).toHaveBeenLastCalledWith(id)
    }
    const seen = new Set<string>()
    for (const name of ["Pôle Recherche", "Bureau du chef", "Pôle Page", "Pôle Ollama"]) {
      const room = overlay.querySelector(`[aria-label="${name}"][role="button"]`)
      if (!room) continue
      click(room)
      const panel = overlay.querySelector('[role="region"]')!
      for (const button of [...panel.querySelectorAll("button")].slice(1)) {
        const entry = [...expected].find(([handle]) => button.textContent?.includes(handle))
        expect(entry).toBeDefined()
        click(button)
        expect(select).toHaveBeenLastCalledWith(entry![1])
        seen.add(entry![0])
      }
      click(panel.querySelector("button")!)
    }
    expect(seen).toEqual(new Set(expected.keys()))
    expect(select).toHaveBeenCalledTimes(18)
    expect(close).not.toHaveBeenCalled()
  })

  it("opens a room, selects an agent and returns by Escape, button or outside click", () => {
    const onSelectTerminal = vi.fn<(id: string) => void>()
    const onClose = vi.fn<() => void>()
    const overlay = openBureau({ onSelectTerminal, onClose })
    const room = overlay.querySelector('[aria-label="Pôle Recherche"][role="button"]')!
    const click = (element: Element) =>
      act(() => element.dispatchEvent(new MouseEvent("click", { bubbles: true })))
    click(room)
    const panel = overlay.querySelector('[role="region"][aria-label="Pôle Recherche"]')!
    expect(panel).not.toBeNull()
    const agentButton = [...panel.querySelectorAll("button")].find((button) =>
      button.textContent?.includes("@crow"),
    )!
    click(agentButton)
    expect(onSelectTerminal).toHaveBeenCalledWith("t2")
    act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })))
    expect(onClose).not.toHaveBeenCalled()
    expect(overlay.querySelector('[role="region"]')).toBeNull()
    click(room)
    click(overlay.querySelector('[role="region"] button')!)
    expect(overlay.querySelector('[role="region"]')).toBeNull()
    click(room)
    click(overlay.querySelector(".bureau-viewport svg")!)
    expect(overlay.querySelector('[role="region"]')).toBeNull()
  })

  it("connects zoom buttons to the scene and tracks elapsed state before the panel opens", () => {
    vi.useFakeTimers()
    try {
      const overlay = openBureau()
      const svg = overlay.querySelector(".bureau-viewport svg")!
      const initial = svg.getAttribute("viewBox")!.split(" ").map(Number)
      const click = (element: Element) =>
        act(() => element.dispatchEvent(new MouseEvent("click", { bubbles: true })))
      click(overlay.querySelector('[aria-label="Agrandir le zoom"]')!)
      expect(Number(svg.getAttribute("viewBox")!.split(" ")[2])).toBeLessThan(initial[2]!)
      click(overlay.querySelector('[aria-label="Ajuster le zoom"]')!)
      expect(svg.getAttribute("viewBox")!.split(" ").map(Number)).toEqual(initial)
      act(() => vi.advanceTimersByTime(120000))
      click(overlay.querySelector('[aria-label="Pôle Recherche"][role="button"]')!)
      expect(overlay.querySelector('[role="region"]')?.textContent).toContain("depuis 2 min")
    } finally {
      vi.useRealTimers()
    }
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
