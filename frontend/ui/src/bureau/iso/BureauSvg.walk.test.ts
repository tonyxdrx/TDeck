import { describe, expect, it } from "vitest"

import { sortNearby } from "./BureauSvg"
import type { Item } from "./iso"

describe("sortNearby", () => {
  it("reorders only the walker and objects within two units", () => {
    const far1: Item = { key: 100, svg: null, bb: [20, 20, 21, 21] }
    const near1: Item = { key: 8, svg: null, bb: [3, 3, 4, 4] }
    const moving: Item = { key: 1, svg: null, bb: [1, 1, 1.2, 1.2] }
    const near2: Item = { key: 3, svg: null, bb: [2, 2, 3, 3] }
    const far2: Item = { key: 0, svg: null, bb: [30, 30, 31, 31] }
    const before = [far1, near1, moving, near2, far2]
    const after = sortNearby(before, moving, 3, 3)
    expect(after[0]).toBe(far1)
    expect(after[4]).toBe(far2)
    expect(after.slice(1, 4)).toEqual([near2, moving, near1])
    expect(after.filter((item, index) => item !== before[index]).length).toBeLessThanOrEqual(3)
  })
})
import { render } from "@novadeck/test-kit/render"
import { act, createElement, createRef, type ReactNode } from "react"
import { vi } from "vitest"

import { BureauSvg } from "./BureauSvg"
import type { Walkers } from "./useWalkers"

it("does not start animation inside a paused Bureau", async () => {
  const raf = vi.spyOn(window, "requestAnimationFrame")
  const ref = createRef<Pick<Walkers, "startWalk">>()
  const { unmount } = render(
    createElement("div", { "data-paused": "true" }, createElement(BureauSvg, { walkerRef: ref })),
  )
  await act(async () => {})
  act(() => {
    ref.current!.startWalk("quartz", { x: 1.75, y: 1.4 }, { x: 4, y: 7 })
  })
  expect(raf).not.toHaveBeenCalled()
  unmount()
  raf.mockRestore()
})
import type { BureauDesk } from "@novadeck/core/bureau"
import { bureauPlan } from "@novadeck/core/bureau-plan"

const renderToStaticMarkup = (node: ReactNode) => {
  const view = render(createElement("svg", null, node))
  const markup = view.container.firstElementChild!.innerHTML
  view.unmount()
  return markup
}

import { bureauData } from "./bureau-data"
import { agent } from "./creatures"
import { buildQG } from "./scene-qg"
import type { AgentRenderer } from "./scene-qg"
it.each([false, true])("preserves the static painter output (dark=%s)", (dark) => {
  const markup = renderToStaticMarkup(createElement(BureauSvg, { dark }))
  const expected = renderToStaticMarkup(createElement("g", null, buildQG(dark).render())).slice(
    3,
    -4,
  )
  expect(markup).toContain(expected)
})
it("does not schedule animation while the document is hidden", async () => {
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true)
  const raf = vi.spyOn(window, "requestAnimationFrame")
  const ref = createRef<Pick<Walkers, "startWalk">>()
  const { unmount } = render(createElement(BureauSvg, { walkerRef: ref }))
  await act(async () => {})
  act(() => {
    ref.current!.startWalk("quartz", { x: 1.75, y: 1.4 }, { x: 4, y: 7 })
  })
  expect(raf).not.toHaveBeenCalled()
  unmount()
  raf.mockRestore()
  hidden.mockRestore()
})
it("renders a walking creature at its changing position", () => {
  const position = { x: 4, y: 7, done: false, bounce: 1, mirror: true, key: 10.95, opacity: 1 }
  const markup = renderToStaticMarkup(createElement(BureauSvg, { walking: { quartz: position } }))
  expect(markup).toContain("translate(0 -1)")
  expect(markup).toContain("scale(-1 1)")
})

const demoDesks = (): BureauDesk[] => [
  {
    terminalId: "chef",
    handle: "raven",
    ai: "claude",
    role: "chef",
    ledBy: null,
    leads: ["crow", "owl"],
    state: "working",
    bubble: "au travail",
  },
  {
    terminalId: "crow",
    handle: "crow",
    ai: "codex",
    role: "sous-chef",
    ledBy: "chef",
    leads: ["kimi", "glm"],
    state: "waiting",
    bubble: "attend une réponse",
  },
  {
    terminalId: "owl",
    handle: "owl",
    ai: "agy",
    role: "sous-chef",
    ledBy: "chef",
    leads: ["spark"],
    state: "working",
    bubble: "au travail",
  },
  {
    terminalId: "spark",
    handle: "spark",
    ai: "deepseek",
    role: "ouvrier",
    ledBy: "owl",
    leads: [],
    state: "idle",
    bubble: "au repos",
  },
  {
    terminalId: "kimi",
    handle: "kimi",
    ai: "ollama-kimi",
    role: "ouvrier",
    ledBy: "crow",
    leads: [],
    state: "done",
    bubble: "fini",
  },
  {
    terminalId: "glm",
    handle: "glm",
    ai: "ollama-glm",
    role: "ouvrier",
    ledBy: "crow",
    leads: [],
    state: "error",
    bubble: "bloqué",
  },
]

it("does not warn about React keys while six agents walk", () => {
  const scene = bureauData(demoDesks(), bureauPlan(demoDesks()))
  const walking = Object.fromEntries(
    scene.agents.map((a) => [
      a.id,
      {
        x: a.x + 0.1,
        y: a.y,
        done: false,
        bounce: 0,
        mirror: false,
        key: a.x + a.y,
        opacity: 1,
      },
    ]),
  )
  const errors = vi.spyOn(console, "error").mockImplementation(() => {})
  const view = render(createElement(BureauSvg, { data: scene.agents, opts: scene.opts, walking }))
  const moved = Object.fromEntries(
    scene.agents.map((a) => [
      a.id,
      {
        x: a.x + 0.8,
        y: a.y + 0.4,
        done: false,
        bounce: 1,
        mirror: false,
        key: a.x + a.y,
        opacity: 1,
      },
    ]),
  )
  view.rerender(createElement(BureauSvg, { data: scene.agents, opts: scene.opts, walking: moved }))
  expect(errors.mock.calls.flat().join(" ")).not.toMatch(/unique.*key/i)
  view.unmount()
  errors.mockRestore()
})
const setupJourneys = (desks: BureauDesk[]) => {
  vi.useFakeTimers()
  vi.setSystemTime(0)
  vi.spyOn(document, "hidden", "get").mockReturnValue(false)
  const positions = new Map<string, { x: number; y: number }>()
  const history: { id: string; x: number; y: number; at: number }[] = []
  const renderAgent: AgentRenderer = (scene, value, dark) => {
    positions.set(value.id, { x: value.x, y: value.y })
    history.push({ id: value.id, x: value.x, y: value.y, at: Date.now() })
    agent(scene, value.x, value.y, value.name, value.model, value.state, { dark, id: value.id })
  }
  const viewOf = (data: BureauDesk[]) => {
    const scene = bureauData(data, bureauPlan(data))
    return createElement(BureauSvg, { data: scene.agents, opts: scene.opts, renderAgent })
  }
  const view = render(viewOf(desks))
  const advance = (ms: number) => {
    for (let i = 0; i < ms / 250; i++) act(() => vi.advanceTimersByTime(250))
  }
  return { view, viewOf, positions, advance, history }
}
const finishJourneys = (view: ReturnType<typeof render>) => {
  view.unmount()
  vi.restoreAllMocks()
  vi.useRealTimers()
}

it("walks the six-agent demo worker to cafe and back", () => {
  const desks = demoDesks()
  const { view, viewOf, positions, advance } = setupJourneys(desks)
  const seat = positions.get("spark")!
  vi.setSystemTime(121_000)
  act(() => vi.advanceTimersByTime(200))
  advance(30000)
  expect(positions.get("spark")!.x).toBeCloseTo(9.2, 1)
  expect(positions.get("spark")!.y).toBeCloseTo(13.9, 1)
  view.rerender(
    viewOf(
      desks.map((d) =>
        d.terminalId === "spark" ? { ...d, state: "working", bubble: "au travail" } : d,
      ),
    ),
  )
  advance(30000)
  expect(positions.get("spark")!.x).toBeCloseTo(seat.x, 1)
  expect(positions.get("spark")!.y).toBeCloseTo(seat.y, 1)
  finishJourneys(view)
}, 30000)

it("starts cafe after five seconds when the demo action is activated", () => {
  const { view, positions, advance } = setupJourneys(demoDesks())
  const seat = positions.get("spark")!
  act(() => window.dispatchEvent(new Event("novadeck-demo-bureau-cafe")))
  advance(4750)
  expect(positions.get("spark")).toEqual(seat)
  advance(3000)
  expect(positions.get("spark")).not.toEqual(seat)
  finishJourneys(view)
}, 30000)

it("walks the six-agent demo participants to the meeting and back", () => {
  const desks = demoDesks().map((d) =>
    d.terminalId === "spark" ? { ...d, state: "working" as const } : d,
  )
  const { view, viewOf, positions, advance, history } = setupJourneys(desks)
  const seats = [positions.get("chef")!, positions.get("owl")!]
  const updated = desks.map((d) =>
    d.terminalId === "chef" || d.terminalId === "owl" ? { ...d, bubble: "Mission commune" } : d,
  )
  view.rerender(viewOf(updated))
  advance(40000)
  for (const id of ["chef", "owl"]) {
    const arrivals = history.filter(
      (p) => p.id === id && Math.abs(p.y - 11) < 0.01 && p.x >= 16.3 && p.x <= 17.5,
    )
    expect(arrivals.length).toBeGreaterThan(0)
    expect(arrivals.at(-1)!.at - arrivals[0]!.at).toBeGreaterThanOrEqual(4000)
  }
  expect(positions.get("chef")!.x).toBeCloseTo(seats[0]!.x, 1)
  expect(positions.get("owl")!.x).toBeCloseTo(seats[1]!.x, 1)
  finishJourneys(view)
}, 30000)

it("walks the six-agent demo worker to the fridge and back", () => {
  const desks = demoDesks().map((d) =>
    d.terminalId === "spark" ? { ...d, state: "working" as const } : d,
  )
  const { view, viewOf, positions, advance } = setupJourneys(desks)
  const seat = positions.get("spark")!
  view.rerender(
    viewOf(
      desks.map((d) => (d.terminalId === "spark" ? { ...d, state: "done", bubble: "fini" } : d)),
    ),
  )
  advance(12000)
  expect(positions.get("spark")!.x).not.toBeCloseTo(seat.x, 1)
  advance(30000)
  expect(positions.get("spark")!.x).toBeCloseTo(seat.x, 1)
  expect(positions.get("spark")!.y).toBeCloseTo(seat.y, 1)
  finishJourneys(view)
}, 30000)
