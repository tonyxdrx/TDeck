import { describe, expect, it } from "../../test"
import { bubbles } from "./bubbles"
import { createIso } from "./iso"
import type { QgAgent } from "./scene-qg"

const agent = (id: number, state: QgAgent["state"]): QgAgent => ({
  id: String(id),
  name: `agent${id}`,
  model: "Codex",
  state,
  x: (id % 6) * 2.8,
  y: Math.floor(id / 6) * 2.8,
})

describe("bulles", () => {
  it("retient les trois blocages les plus anciens et expire fini à quatre secondes", () => {
    const agents = [
      ...Array.from({ length: 5 }, (_, i) => agent(i, "bloque")),
      ...Array.from({ length: 4 }, (_, i) => agent(i + 5, "attend")),
      agent(9, "fini"),
      agent(10, "fini"),
    ]
    const times = new Map(agents.map((a, i) => [a.id, { state: a.state, since: 100 + i }]))
    expect(bubbles(agents, times, 1000).map((b) => b.agent.id)).toEqual(["0", "1", "2"])
    expect(bubbles(agents.slice(4), times, 1000).map((b) => b.agent.id)).toEqual(["4", "5", "6"])
    expect(bubbles(agents.slice(8), times, 1000).map((b) => b.agent.id)).toEqual(["8", "9", "10"])
    expect(bubbles([agents[9]!], times, 4109)).toHaveLength(0)
    expect(bubbles([agents[9]!], times, 4108)).toHaveLength(1)
  })

  it.each([6, 13, 30])("ne superpose pas les bulles pour %i agents", (count) => {
    const agents = Array.from({ length: count }, (_, i) => agent(i, i < 3 ? "bloque" : "travaille"))
    const times = new Map(agents.map((a) => [a.id, { state: a.state, since: 0 }]))
    const result = bubbles(agents, times, 1)
    for (const [i, a] of result.entries())
      for (const b of result.slice(i + 1))
        expect(
          a.box[2] < b.box[0] || b.box[2] < a.box[0] || a.box[3] < b.box[1] || b.box[3] < a.box[1],
        ).toBe(true)
    for (const { box } of result) {
      expect(box[0]).toBeGreaterThanOrEqual(0)
      expect(box[1]).toBeGreaterThanOrEqual(0)
      expect(box[2]).toBeLessThanOrEqual(1280)
      expect(box[3]).toBeLessThanOrEqual(700)
    }
    for (const bubble of result)
      for (const a of agents) {
        const [x, y] = createIso().P(a.x, a.y, 0.38)
        const width = a.name.length * 7.4 + 36
        const label = [x - width / 2, y - 76, x + width / 2, y - 54]
        expect(
          bubble.box[2] < label[0]! ||
            label[2]! < bubble.box[0] ||
            bubble.box[3] < label[1]! ||
            label[3]! < bubble.box[1],
        ).toBe(true)
      }
  })
})
