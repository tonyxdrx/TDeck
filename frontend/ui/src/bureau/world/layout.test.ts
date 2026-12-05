import { writeFileSync } from "node:fs"
import { resolve } from "node:path"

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
  ai: "codex",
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
const mixed = (): readonly BureauDesk[] => [
  ...six(),
  desk("extra", "ouvrier", "agy"),
  { ...desk("profile1", "solo", null), ai: "deepseek" },
  { ...desk("profile2", "solo", null), ai: "ollama-glm" },
  desk("free1", "solo", null),
  desk("free2", "solo", null),
  desk("free3", "solo", null),
]
// Behaviour checks shared by every team shape: bounded layout, nothing stacked
// but a computer on its desk, one desk place per agent, commons reachable.
const verify = (fixture: readonly BureauDesk[], size: number): void => {
  const layout = worldLayout(fixture)
  expect(layout.spots.size).toBe(size)
  const rooms = layout.zones.filter((zone) => zone.kind === "room")
  for (let i = 0; i < rooms.length; i++)
    for (const other of rooms.slice(i + 1)) {
      const a = rooms[i]!
      expect(
        a.x1 + 1 < other.x0 || other.x1 + 1 < a.x0 || a.z1 + 1 < other.z0 || other.z1 + 1 < a.z0,
      ).toBe(true)
    }
  expect(layout.zones.some((zone) => zone.kind === "jardin")).toBe(true)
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
      "codex",
      "chef",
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
      expect(layout.blocked.has(at)).toBe(
        item.kind !== "chairDesk" &&
          item.kind !== "rugRectangle" &&
          item.kind !== "path" &&
          item.kind !== "pouf",
      )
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

  it("furnishes the hall, meeting room and garden", () => {
    const layout = worldLayout(six())
    const of = (kind: string) => layout.furniture.filter((item) => item.kind === kind)
    expect(of("desk")).toHaveLength(6)
    expect(of("computer")).toHaveLength(6)
    expect(of("chairDesk")).toHaveLength(6)
    expect(of("tree")).toHaveLength(2)
    expect(of("flowers")).toHaveLength(3)
    expect(of("bench")).toHaveLength(1)
    expect(of("pouf").length).toBeGreaterThanOrEqual(2)
    expect(of("kitchenCoffeeMachine")).toHaveLength(1)
    expect(of("table")).toHaveLength(1)
    expect(of("board")).toHaveLength(1)
  })

  it("opens each room towards the hall", () => {
    const layout = worldLayout(six())
    const hall = layout.zones.find((zone) => zone.kind === "hall")!
    for (const zone of layout.zones.filter((each) => each.kind === "room")) {
      const z = zone.z0 > hall.z1 ? zone.z0 : zone.z1
      const x = Math.floor((zone.x0 + zone.x1) / 2)
      expect(layout.blocked.has(`${x},${z}`)).toBe(false)
    }
  })

  it("separates rooms and puts every member in the assigned room", () => {
    const fixtures: readonly (readonly BureauDesk[])[] = [
      team(1),
      [...six(), desk("extra", "ouvrier", "agy")],
      solo(12),
      [
        ...feast().slice(0, 10),
        { ...desk("profile", "solo", null), ai: "ollama-new" },
        desk("free", "solo", null),
      ],
      [desk("lead", "sous-chef", null)],
      [
        desk("lead", "sous-chef", null),
        desk("worker", "ouvrier", "lead"),
        desk("free", "solo", null),
      ],
    ]
    for (const fixture of fixtures) {
      verify(fixture, fixture.length)
      const layout = worldLayout(fixture)
      const rooms = layout.zones.filter((zone) => zone.kind === "room")
      for (let i = 0; i < rooms.length; i++) {
        const a = rooms[i]!
        for (const b of rooms.slice(i + 1))
          expect(a.x1 + 1 < b.x0 || b.x1 + 1 < a.x0 || a.z1 + 1 < b.z0 || b.z1 + 1 < a.z0).toBe(
            true,
          )
      }
      const garden = layout.zones.find((zone) => zone.kind === "jardin")!
      const hall = layout.zones.find((zone) => zone.kind === "hall")!
      expect(garden.x0).toBe(0)
      expect(garden.z0).toBeGreaterThan(hall.z1)
      expect(layout.zones.some((zone) => zone.kind === "couloir")).toBe(true)
      for (const member of fixture) {
        const spot = layout.spots.get(member.terminalId)!
        for (const place of ["desk", "salon", "cafe", "board"] as const) {
          const cell = spot[place]
          expect(layout.blocked.has(`${cell.x},${cell.z}`)).toBe(false)
          expect(findPath(layout, spot.desk, cell).length).toBeGreaterThan(0)
        }
        const room = rooms.find(
          (zone) =>
            spot.desk.x >= zone.x0 &&
            spot.desk.x <= zone.x1 &&
            spot.desk.z >= zone.z0 &&
            spot.desk.z <= zone.z1,
        )!
        expect(room).toBeDefined()
        const leader = fixture.find(
          (each) => each.terminalId === member.ledBy && each.role === "sous-chef",
        )
        if (member.role === "ouvrier" && leader) {
          expect(room.leaderId).toBe(leader.terminalId)
          expect(room.ai).toBe(leader.ai)
        }
        if (member.role === "ouvrier" && !leader) expect(room.area).toBe("profils")
        if (member.role === "chef") expect(room.area).toBe("chef")
        if (member.role === "solo")
          expect(room.area).toBe(member.ai === "codex" ? "libre" : "profils")
      }
    }
  })

  it("forms an L, varies room widths, and recesses the chief", () => {
    const fixture = [
      desk("chef", "chef", null),
      desk("a", "sous-chef", "chef"),
      desk("b", "sous-chef", "chef"),
      desk("a1", "ouvrier", "a"),
      ...Array.from({ length: 4 }, (_, i) => desk(`b${i}`, "ouvrier", "b")),
      { ...desk("p1", "solo", null), ai: "deepseek" },
      { ...desk("p2", "solo", null), ai: "ollama-glm" },
      desk("free", "solo", null),
    ]
    const layout = worldLayout(fixture)
    const hall = layout.zones.find((z) => z.kind === "hall")!
    const garden = layout.zones.find((z) => z.kind === "jardin")!
    const rooms = layout.zones.filter((z) => z.kind === "room")
    const chief = rooms.find((z) => z.area === "chef")!
    expect(chief.z0).toBe(1)
    expect(
      layout.furniture.some(
        (f) =>
          f.kind === "wallGlass" &&
          f.x >= chief.x0 &&
          f.x <= chief.x1 &&
          f.z >= chief.z0 &&
          f.z <= chief.z1,
      ),
    ).toBe(true)
    expect(new Set(rooms.map((z) => z.x1 - z.x0 + 1)).size).toBeGreaterThan(1)
    expect(hall.z1 - hall.z0 + 1).toBe(3)
    expect(garden.z0).toBeGreaterThan(hall.z1)
    for (const zone of layout.zones.filter(
      (z) => (z.kind === "room" || z.kind === "board" || z.kind === "cafe") && z.z0 > hall.z1,
    ))
      expect(zone.x0).toBeGreaterThan(garden.x1)
    for (const room of rooms)
      expect(
        fixture.some((member) => {
          const p = layout.spots.get(member.terminalId)!.desk
          return p.x >= room.x0 && p.x <= room.x1 && p.z >= room.z0 && p.z <= room.z1
        }),
      ).toBe(true)
    verify(fixture, fixture.length)
  })

  it("balances extra poles and keeps zones within the building", () => {
    const fixture = [
      desk("chef", "chef", null),
      ...Array.from({ length: 5 }, (_, i) => desk(`lead${i}`, "sous-chef", "chef")),
    ]
    const layout = worldLayout(fixture)
    const hall = layout.zones.find((z) => z.kind === "hall")!
    const poles = layout.zones.filter((z) => z.area === "pole")
    expect(poles.filter((z) => z.z0 < hall.z0)).toHaveLength(4)
    expect(poles.filter((z) => z.z0 > hall.z1)).toHaveLength(1)
    for (const zone of layout.zones) {
      expect(zone.x1).toBeLessThan(layout.width)
      expect(zone.z1).toBeLessThan(layout.depth)
    }
    verify(fixture, fixture.length)
    verify(mixed(), 12)
  })

  it("places profiles in the south and balances the movable rooms", () => {
    const layout = worldLayout(mixed())
    const hall = layout.zones.find((z) => z.kind === "hall")!
    const profile = layout.zones.find((z) => z.area === "profils")!
    const free = layout.zones.find((z) => z.area === "libre")!
    expect(profile.z0).toBeGreaterThan(hall.z1)
    expect(free.z0).toBeLessThan(hall.z0)
    const north = layout.zones.filter((z) => z.kind === "room" && z.z0 < hall.z0)
    const south = layout.zones.filter(
      (z) => (z.kind === "room" || z.kind === "board") && z.z0 > hall.z1,
    )
    const northWidth = Math.max(...north.map((z) => z.x1 + 1))
    const southWidth = Math.max(...south.map((z) => z.x1 + 1))
    expect(Math.abs(northWidth - southWidth)).toBeLessThanOrEqual(3)
  })

  it("keeps cafe fixed, routes to two rows of rest places, and avoids wide empty zones", () => {
    for (const fixture of [
      mixed(),
      six(),
      ...Array.from({ length: 12 }, (_, i) => team(i + 1)),
      solo(12),
    ]) {
      const layout = worldLayout(fixture)
      const cafe = layout.zones.find((zone) => zone.kind === "cafe")!
      expect(cafe.x1 - cafe.x0 + 1).toBe(6)
      expect(layout.furniture.filter((f) => f.kind === "pouf")).toHaveLength(3)
      expect(layout.furniture.filter((f) => f.kind === "loungeSofa")).toHaveLength(1)
      for (const seat of layout.spots.values()) {
        expect(seat.salon.x).toBeGreaterThanOrEqual(cafe.x0)
        expect(seat.salon.x).toBeLessThanOrEqual(cafe.x1)
        expect(layout.blocked.has(`${seat.salon.x},${seat.salon.z}`)).toBe(false)
      }
      for (const zone of layout.zones) {
        let emptyColumns = 0
        for (let x = zone.x0; x <= zone.x1; x++) {
          const hasFurniture = layout.furniture.some(
            (f) => f.x === x && f.z >= zone.z0 && f.z <= zone.z1,
          )
          emptyColumns = hasFurniture ? 0 : emptyColumns + 1
          expect(emptyColumns, `${zone.id} x=${x}, agents=${fixture.length}`).toBeLessThanOrEqual(2)
        }
      }
      verify(fixture, fixture.length)
    }
  })

  it("minimizes the wing difference while keeping profiles south", () => {
    const fixtures = [
      mixed(),
      six(),
      solo(12),
      ...Array.from({ length: 12 }, (_, i) => team(i + 1)),
      [
        desk("chef", "chef", null),
        ...Array.from({ length: 5 }, (_, i) => desk(`lead${i}`, "sous-chef", "chef")),
      ],
    ]
    for (const fixture of fixtures) {
      const layout = worldLayout(fixture)
      const hall = layout.zones.find((zone) => zone.kind === "hall")!
      const rooms = layout.zones.filter((zone) => zone.kind === "room")
      const firstPoles = new Set(
        fixture
          .filter((member) => member.role === "sous-chef")
          .slice(0, 3)
          .map((member) => member.terminalId),
      )
      const fixedNorth = rooms.filter((zone) => zone.area === "chef" || firstPoles.has(zone.id))
      const profiles = rooms.filter((zone) => zone.area === "profils")
      const candidates = rooms.filter(
        (zone) => zone.area === "libre" || (zone.area === "pole" && !firstPoles.has(zone.id)),
      )
      const widthOf = (zone: (typeof rooms)[number]) => zone.x1 - zone.x0 + 1
      const baseNorth =
        fixedNorth.reduce((sum, zone) => sum + widthOf(zone), 0) +
        Math.max(0, fixedNorth.length - 1)
      const baseSouth = 18 + profiles.reduce((sum, zone) => sum + widthOf(zone) + 1, 0)
      const gaps = Array.from({ length: 2 ** candidates.length }, (_, mask) => {
        let n = baseNorth,
          south = baseSouth,
          count = fixedNorth.length
        candidates.forEach((zone, i) => {
          if (mask & (1 << i)) {
            n += widthOf(zone) + (count > 0 ? 1 : 0)
            count++
          } else south += widthOf(zone) + 1
        })
        return Math.abs(n - south)
      })
      const actualNorth = Math.max(
        0,
        ...rooms.filter((zone) => zone.z0 < hall.z0).map((zone) => zone.x1 + 1),
      )
      const actualSouth = Math.max(
        ...layout.zones
          .filter((zone) => (zone.kind === "room" || zone.kind === "board") && zone.z0 > hall.z1)
          .map((zone) => zone.x1 + 1),
      )
      expect(Math.abs(actualNorth - actualSouth)).toBe(Math.min(...gaps))
      expect(profiles.every((zone) => zone.z0 > hall.z1)).toBe(true)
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

  it("seats a second chef in a pole: one glass office only, as in the demo", () => {
    const desks = [
      desk("c1", "chef", null, ["s1"]),
      desk("s1", "sous-chef", "c1", ["w1"]),
      desk("w1", "ouvrier", "s1"),
      desk("c2", "chef", null, ["w2"]),
      desk("w2", "ouvrier", "c2"),
      desk("solo", "solo", null),
    ]
    const layout = worldLayout(desks)
    for (const each of desks) expect(layout.spots.has(each.terminalId)).toBe(true)
    expect(layout.zones.filter((zone) => zone.area === "chef")).toHaveLength(1)
    const second = layout.zones.find((zone) => zone.id === "c2")
    expect(second?.area).toBe("pole")
    verify(desks, desks.length)
  })
})

// The requested plan is generated from the same world data that the scene consumes.
const ascii = (layout: WorldLayout): string => {
  const cells = Array.from({ length: layout.depth }, () =>
    Array.from({ length: layout.width }, () => " "),
  )
  const set = (x: number, z: number, value: string): void => {
    cells[z]![x] = value
  }
  const poles = layout.zones.filter((zone) => zone.kind === "room" && zone.area === "pole")
  const zoneSymbol = (zone: WorldLayout["zones"][number]): string => {
    if (zone.kind === "room") {
      if (zone.area === "chef") return "x"
      if (zone.area === "profils") return "p"
      if (zone.area === "libre") return "l"
      return "abdefgimnqtuvw"[poles.indexOf(zone)]!
    }
    return { couloir: "o", cafe: "k", salon: "s", board: "r", hall: "h", jardin: "j" }[zone.kind]
  }
  for (const zone of layout.zones)
    for (let z = zone.z0; z <= zone.z1; z++)
      for (let x = zone.x0; x <= zone.x1; x++) set(x, z, zoneSymbol(zone))
  const symbols: Partial<Record<WorldLayout["furniture"][number]["kind"], string>> = {
    wall: "#",
    wallHalf: "#",
    wallCorner: "#",
    wallGlass: "|",
    desk: "D",
    chairDesk: "c",
    rugRectangle: "~",
    tree: "T",
    flowers: "*",
    path: ".",
    bench: "b",
    pouf: "U",
    table: "t",
    board: "B",
    shelf: "S",
    loungeSofa: "F",
    plant: "P",
    lampRoundFloor: "L",
    kitchenCoffeeMachine: "K",
    counter: "C",
  }
  for (const item of layout.furniture) {
    const symbol = symbols[item.kind]
    if (symbol) set(item.x, item.z, symbol)
  }
  return cells.map((row) => row.join("")).join("\n")
}

if (process.env.GENERATE_PLAN_ASCII) {
  const examples = [
    ["1 agent", team(1)],
    ["6 agents", six()],
    ["12 agents", mixed()],
  ] as const
  const sections = examples.map(
    ([title, fixture]) => "## " + title + "\n\n```text\n" + ascii(worldLayout(fixture)) + "\n```",
  )
  writeFileSync(
    resolve(process.env.GENERATE_PLAN_ASCII),
    "# Plans du Bureau générés par worldLayout\n\nUne case = un caractere. Zones : o couloir, k cafe, s salon, r reunion, h hall, j jardin, x chef, a/b/... poles, p profils, l libre. Mobilier : # mur, | vitrage, D bureau, c chaise, ~ tapis, T arbre, * fleurs, . allee, b banc, U pouf, C comptoir, S bibliotheque, F canape.\n\n" +
      sections.join("\n\n") +
      "\n",
  )
}
