import { render } from "@novadeck/test-kit/render"
import { act } from "react"
import { vi } from "vitest"

import { describe, expect, it } from "../../test"
import { BureauSvg } from "./BureauSvg"
import type { QgAgent } from "./scene-qg"

describe("interactions des agents", () => {
  it("rend les six agents accessibles au clavier, même en mouvement réduit", () => {
    vi.stubGlobal("matchMedia", () => ({
      matches: true,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    try {
      const states = ["travaille", "attend", "repos", "fini", "bloque", "travaille"] as const
      const agents: QgAgent[] = states.map((state, index) => ({
        id: `agent-${index}`,
        name: `Agent ${index}`,
        model: "Codex",
        state,
        task: index === 0 ? "Mission" : "",
        x: index * 2,
        y: 2,
      }))
      const callback = vi.fn<(id: string) => void>()
      const times = new Map(agents.map((a) => [a.id, { state: a.state, since: Date.now() }]))
      render(<BureauSvg data={agents} onSelectTerminal={callback} stateTimes={times} />)
      for (const [index, agent] of agents.entries()) {
        const node = document.querySelector(`[aria-label^="${agent.name}, "][role="button"]`)!
        expect(node.getAttribute("tabindex")).toBe("0")
        expect(node.getAttribute("aria-label")?.endsWith(index === 0 ? ", Mission" : ", ")).toBe(
          index === 0,
        )
        for (const key of ["Enter", " "]) {
          act(() => node.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })))
        }
      }
      expect(callback.mock.calls).toEqual(agents.flatMap((agent) => [[agent.id], [agent.id]]))
      expect(document.querySelector('[data-bubble-agent="agent-1"]')).not.toBeNull()
      expect(document.querySelector('[data-bubble-agent="agent-4"]')).not.toBeNull()
    } finally {
      vi.unstubAllGlobals()
    }
  })
  it("transmet les identifiants des clics, touches et boutons au même rappel", () => {
    const agents: QgAgent[] = [
      { id: "blocked", name: "Bloqué", model: "Codex", state: "bloque", x: 2, y: 2 },
      { id: "waiting", name: "Attente", model: "Claude", state: "attend", x: 5, y: 2 },
    ]
    const callback = vi.fn<(id: string) => void>()
    const times = new Map(agents.map((a) => [a.id, { state: a.state, since: Date.now() }]))
    render(<BureauSvg data={agents} onSelectTerminal={callback} stateTimes={times} />)
    const click = (node: Element) =>
      act(() => node.dispatchEvent(new MouseEvent("click", { bubbles: true })))
    click(document.querySelector('[aria-label="Bloqué, Bloqué / Erreur"]')!)
    act(() =>
      document
        .querySelector(`[aria-label="Attente, Attend l'utilisateur"]`)!
        .dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })),
    )
    click(
      [...document.querySelectorAll("button")].find((b) => b.textContent === "Voir mon terminal")!,
    )
    click([...document.querySelectorAll("button")].find((b) => b.textContent === "Répondre")!)
    expect(callback.mock.calls).toEqual([["blocked"], ["waiting"], ["blocked"], ["waiting"]])
    for (const id of ["blocked", "waiting"]) {
      const bubble = document.querySelector(`[data-bubble-agent="${id}"]`)!
      expect(bubble.querySelector("[data-bubble-leader]")).not.toBeNull()
      const button = bubble.querySelector("button")!
      expect(button.style.minHeight).toBe("24px")
      expect(button.style.background).not.toBe("")
      expect(button.style.outline).not.toBe("")
    }
  })

  it("affiche la carte après 150 ms au focus, avec les détails et sans animation en mouvement réduit", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-12-07T12:00:00Z"))
    vi.stubGlobal("matchMedia", () => ({
      matches: true,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    try {
      const a: QgAgent = {
        id: "card",
        name: "Alex",
        model: "Codex",
        state: "bloque",
        task: "Mission importante",
        x: 2,
        y: 2,
      }
      const times = new Map([[a.id, { state: a.state, since: Date.now() - 120000 }]])
      const opts = {
        overflow: { rech: 0, page: 0, oll: 0 },
        subtitles: { rech: undefined, page: undefined, chef: undefined, oll: undefined },
        walkAgents: { card: { role: "sous-chef" as const, ledBy: null, pool: "rech" } },
      }
      render(<BureauSvg data={[a]} opts={opts} onSelectTerminal={() => {}} stateTimes={times} />)
      const target = document.querySelector('[aria-label^="Alex, "][role="button"]')!
      expect(document.body.textContent).not.toContain("Mission importante")
      act(() => target.dispatchEvent(new FocusEvent("focusin", { bubbles: true })))
      act(() => vi.advanceTimersByTime(149))
      expect(document.querySelector('[role="tooltip"]')).toBeNull()
      act(() => vi.advanceTimersByTime(1))
      const card = document.querySelector('[role="tooltip"]')!
      expect(card.textContent).toContain("Alex")
      expect(card.textContent).toContain("Codex")
      expect(card.textContent).toContain("sous-chef")
      expect(card.textContent).toContain("Bloqué / Erreur")
      expect(card.textContent).toContain("Mission importante")
      expect(card.textContent).toContain("depuis 2 min")
      expect(target.getAttribute("aria-describedby")).toBe(card.id)
      expect(card.getAttribute("style")).not.toContain("animation")
    } finally {
      vi.unstubAllGlobals()
      vi.useRealTimers()
    }
  })

  it("shows the full state and name for each character on focus and hover", () => {
    vi.useFakeTimers()
    try {
      const states = [
        ["travaille", "Travaille"],
        ["attend", "Attend l'utilisateur"],
        ["repos", "Repos"],
        ["fini", "A fini"],
        ["bloque", "Bloqué / Erreur"],
      ] as const
      const agents: QgAgent[] = states.map(([state], index) => ({
        id: state,
        name: `Agent ${index}`,
        model: "Codex",
        state,
        x: index * 2,
        y: 2,
      }))
      render(<BureauSvg data={agents} onSelectTerminal={() => {}} />)
      for (const [index, agent] of agents.entries()) {
        const target = document.querySelector(`[aria-label="${agent.name}, ${states[index]![1]}"]`)!
        for (const [enter, leave] of [
          ["focusin", "focusout"],
          ["mouseover", "mouseout"],
        ]) {
          act(() => target.dispatchEvent(new Event(enter!, { bubbles: true })))
          act(() => vi.advanceTimersByTime(150))
          const cards = document.querySelectorAll('[role="tooltip"]')
          expect(cards).toHaveLength(1)
          expect(cards[0]?.textContent).toContain(agent.name)
          expect(cards[0]?.textContent).toContain(states[index]![1])
          act(() => target.dispatchEvent(new Event(leave!, { bubbles: true })))
          expect(document.querySelector('[role="tooltip"]')).toBeNull()
        }
      }
    } finally {
      vi.useRealTimers()
    }
  })
})
