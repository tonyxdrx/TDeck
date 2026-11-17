import type { BureauDesk } from "./bureau"
import { bureauPlan } from "./bureau-plan"
import { describe, expect, it } from "./test"

const desk = (
  id: string,
  ledBy: string | null = null,
  role: BureauDesk["role"] = "ouvrier",
): BureauDesk => ({
  terminalId: id,
  handle: id,
  ai: "claude",
  role,
  ledBy,
  leads: [],
  state: "idle",
  bubble: "",
})
const team = [
  desk("chef", null, "chef"),
  desk("codex", "chef", "sous-chef"),
  desk("agy", "chef", "sous-chef"),
  desk("deepseek", "agy"),
  desk("kimi", "codex"),
  desk("glm", "codex"),
]
const room = (plan: ReturnType<typeof bureauPlan>, id: string) => {
  const found = plan.rooms.find((item) => item.kind === "desk" && item.terminalId === id)
  if (!found) throw new Error(`missing ${id}`)
  return found.slot
}
const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y)

describe("bureauPlan", () => {
  it("places teams on distinct spaced slots near their lead", () => {
    const plan = bureauPlan(team)
    expect(room(plan, "chef")).toEqual({ x: 0, y: 0 })
    for (const [worker, lead, other] of [
      ["deepseek", "agy", "codex"],
      ["kimi", "codex", "agy"],
      ["glm", "codex", "agy"],
    ] as const)
      expect(distance(room(plan, worker), room(plan, lead))).toBeLessThan(
        distance(room(plan, worker), room(plan, other)),
      )
    expect(new Set(plan.rooms.map(({ slot }) => `${slot.x},${slot.y}`)).size).toBe(
      plan.rooms.length,
    )
    expect(plan.rooms.every(({ slot }) => slot.x % 2 === 0 && slot.y % 2 === 0)).toBe(true)
    expect(plan.rooms.filter((item) => item.kind !== "desk").map((item) => item.kind)).toEqual([
      "salon",
      "cafe",
      "reunion",
    ])
    const groups = [["chef"], ["codex", "kimi", "glm"], ["agy", "deepseek"]]
    for (const common of plan.rooms.filter((item) => item.kind !== "desk")) {
      const neighbors = groups.filter((group) =>
        group.some((id) => distance(common.slot, room(plan, id)) === 2),
      )
      expect(neighbors.length).toBeGreaterThanOrEqual(2)
    }
    expect(plan.links).toEqual(
      team.slice(1).map(({ ledBy, terminalId }) => ({ lead: ledBy, worker: terminalId })),
    )
    expect(plan.corridors.every(({ from, to }) => from.x === to.x || from.y === to.y)).toBe(true)
    expect(bureauPlan(team)).toEqual(plan)
  })

  it("places a solo at the center and handles an empty roster", () => {
    expect(room(bureauPlan([desk("solo", null, "solo")]), "solo")).toEqual({ x: 0, y: 0 })
    expect(bureauPlan([]).rooms).toHaveLength(3)
  })

  it("places twelve agents and two teams without overlap", () => {
    const desks = [
      ...team,
      desk("chef2", null, "chef"),
      ...Array.from({ length: 5 }, (_, i) => desk(`worker${i}`, "chef2")),
    ]
    const plan = bureauPlan(desks)
    expect(plan.rooms).toHaveLength(16)
    expect(new Set(plan.rooms.map(({ slot }) => `${slot.x},${slot.y}`)).size).toBe(16)
    expect(plan.links).toHaveLength(10)
    expect(plan.rooms.filter((item) => item.kind === "desk").map((item) => item.tint)).toEqual(
      desks.map((_, i) => i % 6),
    )
  })

  it("keeps the first six rooms in place when a seventh agent joins", () => {
    const before = bureauPlan(team)
    const after = bureauPlan([...team, desk("new", "agy")])
    for (const member of team)
      expect(room(after, member.terminalId)).toEqual(room(before, member.terminalId))
  })
})
