import { describe, expect, it } from "vitest"

import { emptyTriggerMemory, walkTriggers, type TriggerAgent } from "./walk-triggers"
const agent = (id: string, extra: Partial<TriggerAgent> = {}): TriggerAgent => ({
  id,
  name: id,
  model: "Codex",
  state: "travaille",
  role: "sous-chef",
  ledBy: "chef",
  pool: "rech",
  x: 1,
  y: 1,
  ...extra,
})
describe("walkTriggers", () => {
  it("limits deterministic strolls, waits, and returns to the seat", () => {
    const agents = Array.from({ length: 60 }, (_, i) => agent(`idle-${i}`, { state: "repos" }))
    const initial = walkTriggers([], agents, 0, emptyTriggerMemory())
    const options = { spontaneous: true }
    expect(walkTriggers(agents, agents, 20_000, initial.memory, options).journeys).toEqual([])
    const outgoing = walkTriggers(agents, agents, 21_000, initial.memory, options)
    expect(outgoing.journeys).toHaveLength(2)
    expect(outgoing.journeys.every((j) => j.kind === "stroll")).toBe(true)
    expect(walkTriggers(agents, agents, 21_000, initial.memory, options).journeys).toEqual(
      outgoing.journeys,
    )
    const positions = Object.fromEntries(
      outgoing.journeys.map((j) => [j.id, { ...j.destination, done: true }]),
    )
    const arrived = walkTriggers(agents, agents, 22_000, outgoing.memory, { ...options, positions })
    expect(
      walkTriggers(agents, agents, 24_999, arrived.memory, { ...options, positions }).journeys,
    ).toEqual([])
    const back = walkTriggers(agents, agents, 28_000, arrived.memory, { ...options, positions })
    expect(back.journeys.filter((j) => j.kind === "return")).toHaveLength(2)
    expect(
      back.journeys
        .filter((j) => j.kind === "return")
        .every((j) => j.destination.x === 1 && j.destination.y === 1),
    ).toBe(true)
  })
  it("does not start strolls while working, reduced, already walking, or at the walker limit", () => {
    const idle = Array.from({ length: 30 }, (_, i) => agent(`idle-${i}`, { state: "repos" }))
    const initial = walkTriggers([], idle, 0, emptyTriggerMemory())
    const blocked = Object.fromEntries(
      Array.from({ length: 6 }, (_, i) => [`other-${i}`, { x: 1, y: 1, done: false }]),
    )
    for (const options of [{ reducedMotion: true }, { positions: blocked }])
      expect(
        walkTriggers(idle, idle, 21_000, initial.memory, { ...options, spontaneous: true })
          .journeys,
      ).toEqual([])
    const moving = Object.fromEntries(idle.map((a) => [a.id, { x: 1, y: 1, done: false }]))
    expect(
      walkTriggers(idle, idle, 21_000, initial.memory, { spontaneous: true, positions: moving })
        .journeys,
    ).toEqual([])
    const working = idle.map((a) => ({ ...a, state: "travaille" as const }))
    expect(
      walkTriggers(idle, working, 21_000, initial.memory, { spontaneous: true }).journeys,
    ).toEqual([])
  })
  it("delays a working mission to allow a meeting", () => {
    const before = [agent("a")],
      after = [agent("a", { task: "nouveau" })]
    const first = walkTriggers(before, after, 0, emptyTriggerMemory())
    expect(first.journeys).toHaveLength(0)
    const next = walkTriggers(after, after, 2000, first.memory)
    expect(next.journeys.map((j) => j.kind)).toEqual(["mission"])
    expect(next.journeys[0]?.destination).toEqual({ x: 1, y: 1 })
  })
  it("ignores tasks when not working", () => {
    for (const state of ["attend", "repos", "fini", "bloque"] as const) {
      const a = agent("a", { state, task: "nouveau" })
      const first = walkTriggers([agent("a")], [a], 1, emptyTriggerMemory())
      expect(
        walkTriggers([a], [a], 3000, first.memory).journeys.filter((j) => j.kind === "mission"),
      ).toEqual([])
    }
  })
  it("reserves distinct cafe seats after 120 seconds", () => {
    const agents = [agent("a", { state: "repos" }), agent("b", { state: "repos" })]
    const initial = walkTriggers([], agents, 0, emptyTriggerMemory())
    expect(walkTriggers(agents, agents, 119000, initial.memory).journeys).toHaveLength(0)
    const later = walkTriggers(agents, agents, 121000, initial.memory)
    expect(later.journeys).toHaveLength(2)
    expect(later.journeys[0]?.destination).not.toEqual(later.journeys[1]?.destination)
  })
  it("sends both participants to meeting without an extra mission", () => {
    const before = [agent("chef", { role: "chef", ledBy: null }), agent("a")]
    const after = before.map((a) => ({ ...a, task: "commun" }))
    const result = walkTriggers(before, after, 0, emptyTriggerMemory())
    expect(result.journeys.map((j) => j.kind)).toEqual(["meeting", "meeting"])
    expect(walkTriggers(after, after, 2001, result.memory).journeys).toEqual([])
  })
  it("matches tasks received separately within two seconds", () => {
    const before = [agent("chef", { role: "chef", ledBy: null }), agent("a")]
    const first = [{ ...before[0]!, task: "commun" }, before[1]!]
    const second = [first[0]!, { ...first[1]!, task: "commun" }]
    const pending = walkTriggers(before, first, 100, emptyTriggerMemory())
    const result = walkTriggers(first, second, 2099, pending.memory)
    expect(result.journeys.map((j) => j.kind)).toEqual(["meeting", "meeting"])
    expect(walkTriggers(second, second, 4000, result.memory).journeys).toEqual([])
  })
  it("limits fridge trips to one agent per pool", () => {
    const before = [agent("a"), agent("b")]
    const after = before.map((a) => ({ ...a, state: "fini" as const }))
    expect(
      walkTriggers(before, after, 0, emptyTriggerMemory()).journeys.map((j) => j.kind),
    ).toEqual(["fridge"])
  })
  it("returns from cafe as soon as the agent works", () => {
    const idle = [agent("a", { state: "repos" })]
    const initial = walkTriggers([], idle, 0, emptyTriggerMemory())
    const cafe = walkTriggers(idle, idle, 121000, initial.memory)
    const working = [agent("a")]
    const back = walkTriggers(idle, working, 121001, cafe.memory, {
      positions: { a: { x: 9.2, y: 13.9, done: true } },
    })
    expect(back.journeys).toMatchObject([{ kind: "return", destination: { x: 1, y: 1 } }])
  })
  it("waits four seconds after meeting arrival before returning", () => {
    const before = [agent("chef", { role: "chef", ledBy: null }), agent("a", { x: 4, y: 5 })]
    const after = before.map((a) => ({ ...a, task: "commun" }))
    const meeting = walkTriggers(before, after, 0, emptyTriggerMemory())
    const positions = { chef: { x: 16.4, y: 11, done: true }, a: { x: 17.4, y: 11, done: true } }
    const arrived = walkTriggers(after, after, 1000, meeting.memory, { positions })
    expect(walkTriggers(after, after, 4999, arrived.memory, { positions }).journeys).toEqual([])
    const back = walkTriggers(after, after, 5000, arrived.memory, { positions })
    expect(back.journeys).toHaveLength(2)
    expect(back.journeys.find((j) => j.id === "a")?.destination).toEqual({ x: 4, y: 5 })
  })
  it("returns from the fridge on arrival and forgets a disappeared agent", () => {
    const before = [agent("a")]
    const after = [agent("a", { state: "fini" })]
    const outgoing = walkTriggers(before, after, 0, emptyTriggerMemory())
    expect(outgoing.journeys[0]).toMatchObject({
      kind: "fridge",
      slide: false,
      destination: { x: 10.3, y: 10.6 },
    })
    const back = walkTriggers(after, after, 1, outgoing.memory, {
      positions: { a: { x: 10, y: 10, done: true } },
    })
    expect(back.journeys).toMatchObject([{ kind: "return", destination: { x: 1, y: 1 } }])
    expect(walkTriggers(after, [], 2, back.memory).memory.trips).toEqual({})
  })
  it("never starts a trip for ordinary status changes", () => {
    const before = [agent("a")]
    for (const state of ["attend", "bloque", "repos"] as const)
      expect(
        walkTriggers(before, [agent("a", { state })], 10, emptyTriggerMemory()).journeys,
      ).toEqual([])
    expect(
      walkTriggers([agent("a", { state: "attend" })], before, 10, emptyTriggerMemory()).journeys,
    ).toEqual([])
  })
})
