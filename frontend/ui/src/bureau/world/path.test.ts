import type { BureauDesk, BureauRole } from "@novadeck/core/bureau"

import { describe, expect, it } from "../../test"
import type { WorldLayout } from "./layout"
import { worldLayout } from "./layout"
import { findPath } from "./path"

const desk = (
  id: string,
  role: BureauRole,
  ledBy: string | null,
  leads: readonly string[] = [],
): BureauDesk => ({
  terminalId: id,
  handle: id,
  ai: "test",
  role,
  ledBy,
  leads,
  state: "idle",
  bubble: "",
})
const six = (): readonly BureauDesk[] => [
  desk("chef", "chef", null, ["codex", "agy"]),
  desk("codex", "sous-chef", "chef", ["deepseek"]),
  desk("agy", "sous-chef", "chef", ["kimi", "glm"]),
  desk("deepseek", "ouvrier", "codex"),
  desk("kimi", "ouvrier", "agy"),
  desk("glm", "ouvrier", "agy"),
]

const plain = (blocked: readonly string[], width = 5, depth = 3): WorldLayout => ({
  width,
  depth,
  blocked: new Set(blocked),
  furniture: [],
  zones: [],
  spots: new Map(),
})

describe("findPath", () => {
  it("returns the single cell when start and end are the same", () => {
    const path = findPath(plain([]), { x: 1, z: 1 }, { x: 1, z: 1 })
    expect(path).toEqual([{ x: 1, z: 1 }])
  })

  it("walks a clear line in exactly one more cell than the Manhattan distance", () => {
    const path = findPath(plain([], 6, 4), { x: 0, z: 0 }, { x: 4, z: 2 })
    expect(path).toHaveLength(7)
    expect(path[0]).toEqual({ x: 0, z: 0 })
    expect(path[path.length - 1]!).toEqual({ x: 4, z: 2 })
  })

  it("returns empty for a blocked or out-of-grid endpoint", () => {
    expect(findPath(plain(["1,1"]), { x: 1, z: 1 }, { x: 2, z: 1 })).toEqual([])
    expect(findPath(plain([]), { x: 0, z: 0 }, { x: 6, z: 1 })).toEqual([])
    expect(findPath(plain([]), { x: -1, z: 0 }, { x: 2, z: 1 })).toEqual([])
  })

  it("returns empty when a full wall seals the start from the end", () => {
    const sealed = plain(["2,0", "2,1", "2,2", "2,3"], 5, 4)
    expect(findPath(sealed, { x: 1, z: 2 }, { x: 3, z: 2 })).toEqual([])
  })

  it("steps on four-neighbour cells only and never on a blocked one", () => {
    const layout = worldLayout(six())
    const seat = layout.spots.get("deepseek")!
    const path = findPath(layout, seat.desk, seat.salon)
    expect(path.length).toBeGreaterThan(1)
    for (let index = 1; index < path.length; index++) {
      const from = path[index - 1]!
      const to = path[index]!
      expect(Math.abs(to.x - from.x) + Math.abs(to.z - from.z)).toBe(1)
      expect(layout.blocked.has(`${to.x},${to.z}`)).toBe(false)
    }
  })

  it("leaves a room through its south opening", () => {
    const layout = worldLayout(six())
    const zone = layout.zones.find((each) => each.kind === "room" && each.id === "codex")!
    const seat = layout.spots.get("codex")!
    const path = findPath(layout, seat.desk, seat.board)
    const crossing = path.findIndex(
      (cell, index) => index > 0 && path[index - 1]!.z === zone.z1 && cell.z === zone.z1 + 1,
    )
    expect(crossing).toBeGreaterThan(-1)
    expect(path[crossing]!.x).toBe(zone.x0 + 2)
  })

  it("reaches every place from every place for each team size", () => {
    for (let size = 1; size <= 12; size++) {
      const desks =
        size === 6
          ? six()
          : Array.from({ length: size }, (_, index) =>
              desk(`t${index}`, index === 0 ? "chef" : "ouvrier", index === 0 ? null : "t0"),
            )
      const layout = worldLayout(desks)
      const seats = [...layout.spots.values()]
      for (const from of seats)
        for (const to of seats)
          for (const place of ["desk", "salon", "cafe", "board"] as const) {
            const target = to[place]
            const route = findPath(layout, from.desk, target)
            expect(route.length).toBeGreaterThan(0)
            const last = route[route.length - 1]!
            expect(last).toEqual(target)
          }
    }
  })
})
