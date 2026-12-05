import type { BureauDesk, BureauRole } from "@novadeck/core/bureau"

import { describe, expect, it } from "../../test"
import type { Place, WorldLayout } from "./layout"
import { worldLayout } from "./layout"
import { findPath } from "./path"

// Une équipe de six comme au prototype : un chef, deux sous-chefs, trois ouvriers.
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
const team = (size: number): readonly BureauDesk[] =>
  Array.from({ length: size }, (_, index) =>
    index === 0 ? desk("t0", "chef", null, ["t1"]) : desk(`t${index}`, "ouvrier", "t0"),
  )
const solo = (size: number): readonly BureauDesk[] =>
  Array.from({ length: size }, (_, index) => desk(`s${index}`, "solo", null))
// Chef + three sub-leads + eight workers: the widest role mix that still fits 12.
const feast = (): readonly BureauDesk[] => [
  desk("chef", "chef", null, ["s1", "s2", "s3"]),
  desk("s1", "sous-chef", "chef", ["w1", "w2", "w3"]),
  desk("s2", "sous-chef", "chef", ["w4", "w5", "w6"]),
  desk("s3", "sous-chef", "chef", ["w7", "w8"]),
  desk("w1", "ouvrier", "s1"),
  desk("w2", "ouvrier", "s1"),
  desk("w3", "ouvrier", "s1"),
  desk("w4", "ouvrier", "s2"),
  desk("w5", "ouvrier", "s2"),
  desk("w6", "ouvrier", "s2"),
  desk("w7", "ouvrier", "s3"),
  desk("w8", "ouvrier", "s3"),
]
// Behaviour checks shared by every team shape: bounded layout, nothing stacked
// but a computer on its desk, one desk place per agent, commons reachable.
const verify = (fixture: readonly BureauDesk[], size: number): void => {
  const layout = worldLayout(fixture)
  expect(layout.spots.size).toBe(size)
  const seen = new Map<string, string[]>()
  for (const item of layout.furniture) {
    expect(item.x).toBeGreaterThanOrEqual(0)
    expect(item.z).toBeGreaterThanOrEqual(0)
    expect(item.x).toBeLessThan(layout.width)
    expect(item.z).toBeLessThan(layout.depth)
    const at = `${item.x},${item.z}`
    seen.set(at, [...(seen.get(at) ?? []), item.kind])
  }
  for (const kinds of seen.values()) {
    if (kinds.length < 2) continue
    expect(kinds.toSorted()).toEqual(["computer", "desk"])
  }
  const seats = [...layout.spots.values()]
  expect(new Set(seats.map((seat) => `${seat.desk.x},${seat.desk.z}`)).size).toBe(size)
  // A worker stands next to its lead at the board, never on the same place.
  const boardOf = new Map(
    fixture.map((each) => [each.terminalId, layout.spots.get(each.terminalId)!.board]),
  )
  for (const each of fixture) {
    const lead = each.ledBy ? boardOf.get(each.ledBy) : undefined
    if (lead) {
      const mine = boardOf.get(each.terminalId)!
      expect(`${mine.x},${mine.z}`).not.toBe(`${lead.x},${lead.z}`)
    }
  }
  for (const seat of seats) {
    expect(findPath(layout, seat.desk, seat.salon).length).toBeGreaterThan(0)
    expect(findPath(layout, seat.desk, seat.cafe).length).toBeGreaterThan(0)
    expect(findPath(layout, seat.desk, seat.board).length).toBeGreaterThan(0)
  }
}

describe("worldLayout", () => {
  const empty = (): WorldLayout => ({
    width: 0,
    depth: 0,
    blocked: new Set(),
    furniture: [],
    zones: [],
    spots: new Map(),
  })
  it("returns an empty world for no desks and refuses more than 12", () => {
    expect(worldLayout([])).toEqual(empty())
    expect(() => worldLayout(team(13))).toThrow(RangeError)
  })

  it("is deterministic for the same desks", () => {
    expect(worldLayout(six())).toEqual(worldLayout(six()))
  })

  it("gives one room zone per group and the three common zones", () => {
    const layout = worldLayout(six())
    expect(layout.zones.filter((zone) => zone.kind === "room").map((zone) => zone.id)).toEqual([
      "chef",
      "codex",
      "agy",
    ])
    const kinds = layout.zones.map((zone) => zone.kind)
    expect(kinds).toContain("salon")
    expect(kinds).toContain("cafe")
    expect(kinds).toContain("board")
  })

  it("covers every desk with its four places, inside the grid, open and where expected", () => {
    const layout = worldLayout(six())
    expect([...layout.spots.keys()].toSorted()).toEqual(
      ["agy", "chef", "codex", "deepseek", "glm", "kimi"].toSorted(),
    )
    const distinct: Record<Place, Set<string>> = {
      desk: new Set(),
      salon: new Set(),
      cafe: new Set(),
      board: new Set(),
    }
    for (const seat of layout.spots.values())
      for (const place of ["desk", "salon", "cafe", "board"] as const) {
        const cell = seat[place]!
        expect(cell.x).toBeGreaterThanOrEqual(0)
        expect(cell.z).toBeGreaterThanOrEqual(0)
        expect(cell.x).toBeLessThan(layout.width)
        expect(cell.z).toBeLessThan(layout.depth)
        expect(layout.blocked.has(`${cell.x},${cell.z}`)).toBe(false)
        distinct[place]!.add(`${cell.x},${cell.z}`)
      }
    expect(distinct.desk.size).toBe(6) // one desk spot per agent
    expect(distinct.salon.size).toBe(6) // one sofa-side place per agent
    expect(distinct.cafe.size).toBe(6)
    expect(distinct.board.size).toBe(2) // exactly the two places in front of the board
  })

  it("blocks walls and solid furniture but leaves chairs and rugs open", () => {
    const layout = worldLayout(six())
    for (const item of layout.furniture) {
      const at = `${item.x},${item.z}`
      expect(layout.blocked.has(at)).toBe(item.kind !== "chairDesk" && item.kind !== "rugRectangle")
    }
  })

  it("stacks nothing: only a computer shares its desk's cell", () => {
    const layout = worldLayout(six())
    const byCell = new Map<string, string[]>()
    for (const item of layout.furniture) {
      const at = `${item.x},${item.z}`
      byCell.set(at, [...(byCell.get(at) ?? []), item.kind])
    }
    for (const kinds of byCell.values()) {
      if (kinds.length < 2) continue
      expect(kinds.toSorted()).toEqual(["computer", "desk"])
    }
  })

  it("kinds every zone: desks with computer, chair and a plant per room; salon, cafe and board sets", () => {
    const layout = worldLayout(six())
    const of = (kind: string) => layout.furniture.filter((item) => item.kind === kind)
    expect(of("desk")).toHaveLength(6)
    expect(of("computer")).toHaveLength(6)
    expect(of("chairDesk")).toHaveLength(6)
    expect(of("wallCorner")).toHaveLength(12) // three rooms, four corners each
    expect(of("plant").length).toBeGreaterThanOrEqual(3) // one corner plant per room
    expect(of("loungeSofa").length).toBeGreaterThanOrEqual(2)
    expect(of("rugRectangle")).toHaveLength(1)
    expect(of("tableCoffee")).toHaveLength(1)
    expect(of("lampRoundFloor")).toHaveLength(1)
    expect(of("kitchenCoffeeMachine")).toHaveLength(1)
    expect(of("table")).toHaveLength(1)
    expect(of("board")).toHaveLength(1)
  })

  it("opens each room through the middle of its south wall", () => {
    const layout = worldLayout(six())
    for (const zone of layout.zones.filter((each) => each.kind === "room")) {
      const south = layout.furniture
        .filter(
          (item) =>
            item.kind.startsWith("wall") &&
            item.z === zone.z1 &&
            item.x >= zone.x0 &&
            item.x <= zone.x1,
        )
        .map((item) => item.x)
      expect(south).not.toContain(zone.x0 + 2) // the opening
      expect(south.length).toBe(zone.x1 - zone.x0) // all other south cells are walls
      expect(layout.blocked.has(`${zone.x0 + 2},${zone.z1}`)).toBe(false)
    }
  })

  it("lays out every team from 1 to 12: nothing overlaps and all seats reach the commons", () => {
    for (let size = 1; size <= 12; size++) verify(team(size), size)
  })

  it("lays out role mixes: all-solo, five and twelve, and the chief-with-three-leads feast", () => {
    verify(solo(1), 1)
    verify(solo(5), 5)
    verify(solo(12), 12)
    verify(feast(), 12)
  })
})
