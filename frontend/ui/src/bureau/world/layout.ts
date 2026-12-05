import type { BureauDesk } from "@novadeck/core/bureau"
import { isAgentProgram } from "@novadeck/core/terminals/process"

export type Cell = { readonly x: number; readonly z: number }
export type Place = "desk" | "salon" | "cafe" | "board"
export type FurnitureKind =
  | "desk"
  | "computer"
  | "chairDesk"
  | "plant"
  | "shelf"
  | "loungeSofa"
  | "rugRectangle"
  | "tableCoffee"
  | "table"
  | "lampRoundFloor"
  | "kitchenCoffeeMachine"
  | "board"
  | "wall"
  | "wallCorner"
  | "wallHalf"
  | "tree"
  | "flowers"
  | "bench"
  | "path"
  | "pouf"
  | "wallGlass"
  | "counter"
export type Furniture = {
  readonly kind: FurnitureKind
  readonly x: number
  readonly z: number
  readonly rot: 0 | 1 | 2 | 3
}
export type Zone = {
  readonly id: string
  readonly kind: "room" | "salon" | "cafe" | "board" | "hall" | "couloir" | "jardin"
  readonly area?: "chef" | "pole" | "profils" | "libre"
  readonly label?: string
  readonly leaderId?: string
  readonly ai?: string
  readonly tint: number
  readonly x0: number
  readonly z0: number
  readonly x1: number
  readonly z1: number
}
export type WorldLayout = {
  readonly width: number
  readonly depth: number
  readonly blocked: ReadonlySet<string>
  readonly furniture: readonly Furniture[]
  readonly zones: readonly Zone[]
  readonly spots: ReadonlyMap<string, Readonly<Record<Place, Cell>>>
}

const tints = [0xd5876d, 0x7ca4c7, 0xad90c8, 0x6cb7c0, 0xdaa96d, 0x9cb47b] as const
const key = (cell: Cell): string => `${cell.x},${cell.z}`
type Builder = { furniture: Furniture[]; blocked: Set<string>; zones: Zone[] }
type Group = {
  id: string
  members: readonly BureauDesk[]
  area: NonNullable<Zone["area"]>
  leader?: BureauDesk
}
type Rect = { x0: number; z0: number; x1: number; z1: number }

const put = (
  b: Builder,
  kind: FurnitureKind,
  x: number,
  z: number,
  rot: 0 | 1 | 2 | 3 = 0,
): void => {
  b.furniture.push({ kind, x, z, rot })
  if (kind !== "chairDesk" && kind !== "rugRectangle" && kind !== "path" && kind !== "pouf")
    b.blocked.add(key({ x, z }))
}

const dimensions = (group: Group): { width: number; depth: number; cols: number } => {
  const cols = Math.min(3, group.members.length)
  return {
    width: group.area === "chef" ? 5 : 2 * cols + 1,
    depth: 2 * Math.ceil(group.members.length / cols) + 2,
    cols,
  }
}

// One opening on the hall-facing side. Glass uses its own provisional model.
const walls = (b: Builder, rect: Rect, doorNorth: boolean, glass: boolean): void => {
  const doorX = Math.floor((rect.x0 + rect.x1) / 2)
  const wall = glass ? "wallGlass" : "wall"
  for (let x = rect.x0; x <= rect.x1; x++) {
    if (!doorNorth || x !== doorX) put(b, wall, x, rect.z0)
    if (doorNorth || x !== doorX) put(b, wall, x, rect.z1)
  }
  for (let z = rect.z0 + 1; z < rect.z1; z++) {
    put(b, wall, rect.x0, z, 1)
    put(b, wall, rect.x1, z, 1)
  }
}

const room = (
  b: Builder,
  group: Group,
  rect: Rect,
  north: boolean,
  spots: Map<string, Record<Place, Cell>>,
  index: number,
): void => {
  const { cols } = dimensions(group)
  walls(b, rect, !north, group.area === "chef")
  group.members.forEach((member, place) => {
    const x = rect.x0 + 1 + 2 * (place % cols) + (group.area === "chef" ? 1 : 0)
    const row = Math.floor(place / cols)
    const z = north ? rect.z0 + 1 + 2 * row : rect.z1 - 1 - 2 * row
    put(b, "desk", x, z)
    put(b, "computer", x, z)
    const seat = { x, z: z + (north ? 1 : -1) }
    put(b, "chairDesk", seat.x, seat.z, north ? 2 : 0)
    spots.set(member.terminalId, { desk: seat, salon: seat, cafe: seat, board: seat })
  })
  if (group.area === "chef") put(b, "shelf", rect.x0 + 1, rect.z0 + 1)
  b.zones.push({
    id: group.id,
    kind: "room",
    area: group.area,
    ...(group.leader ? { leaderId: group.leader.terminalId, ai: group.leader.ai } : {}),
    tint: tints[index % tints.length]!,
    ...rect,
  })
}

export const worldLayout = (desks: readonly BureauDesk[]): WorldLayout => {
  if (desks.length > 12) throw new RangeError("Le monde accueille de 0 à 12 agents")
  if (desks.length === 0)
    return { width: 0, depth: 0, blocked: new Set(), furniture: [], zones: [], spots: new Map() }
  // Only the first chef gets the glass office; any other chef runs a pole like a sous-chef.
  const firstChef = desks.find((desk) => desk.role === "chef")
  const leaders = desks.filter(
    (desk) => desk.role === "sous-chef" || (desk.role === "chef" && desk !== firstChef),
  )
  const groupFor = (desk: BureauDesk): string => {
    if (desk.role === "chef" || desk.role === "sous-chef") return `leader:${desk.terminalId}`
    const leader = leaders.find((each) => each.terminalId === desk.ledBy)
    if (desk.role === "ouvrier" && leader) return `leader:${leader.terminalId}`
    return desk.role === "ouvrier" || !isAgentProgram(desk.ai) ? "profils" : "libre"
  }
  const groups: Group[] = [...new Set(desks.map(groupFor))].map((id) => {
    const members = desks.filter((desk) => groupFor(desk) === id)
    const leader = leaders.find((each) => id === `leader:${each.terminalId}`)
    const area =
      id === "profils"
        ? "profils"
        : id === "libre"
          ? "libre"
          : members[0] === firstChef
            ? "chef"
            : "pole"
    return {
      id: id.startsWith("leader:") ? id.slice(7) : id,
      members,
      area,
      ...(leader ? { leader } : {}),
    }
  })
  const chef = groups.find((group) => group.area === "chef")
  const poles = groups.filter((group) => group.area === "pole")
  const north = poles.slice(0, 3)
  if (chef) north.splice(Math.ceil(north.length / 2), 0, chef)
  const south = groups.filter((group) => group.area === "profils")
  const extra = [...poles.slice(3), ...groups.filter((group) => group.area === "libre")]
  const b: Builder = { furniture: [], blocked: new Set(), zones: [] }
  const spots = new Map<string, Record<Place, Cell>>()
  const cafeWidth = 6
  const span = (items: readonly Group[]): number =>
    items.reduce((sum, group) => sum + dimensions(group).width, 0) + Math.max(0, items.length - 1)
  const southSpan = (items: readonly Group[]): number =>
    5 + 1 + cafeWidth + 1 + 5 + items.reduce((sum, group) => sum + 1 + dimensions(group).width, 0)
  let bestMask = 0
  let bestGap = Infinity
  for (let mask = 0; mask < 2 ** extra.length; mask++) {
    const northExtra = extra.filter((_, index) => (mask & (1 << index)) !== 0)
    const southExtra = extra.filter((_, index) => (mask & (1 << index)) === 0)
    const gap = Math.abs(span([...north, ...northExtra]) - southSpan([...south, ...southExtra]))
    if (gap < bestGap) {
      bestGap = gap
      bestMask = mask
    }
  }
  extra.forEach((group, index) => ((bestMask & (1 << index)) !== 0 ? north : south).push(group))
  const width = span(north)
  const worldWidth = Math.max(width, southSpan(south))
  const northDepth = Math.max(
    4,
    ...north.map((group) => dimensions(group).depth + (group.area === "chef" ? 1 : 0)),
  )
  const hallZ = northDepth + 1
  let x = 0
  north.forEach((group, index) => {
    const d = dimensions(group),
      z0 = group.area === "chef" ? 1 : 0
    room(b, group, { x0: x, z0, x1: x + d.width - 1, z1: z0 + d.depth - 1 }, true, spots, index)
    x += d.width
    if (index < north.length - 1) {
      b.zones.push({
        id: `north-corridor-${index}`,
        kind: "couloir",
        tint: 0xe4d9d3,
        x0: x,
        x1: x,
        z0: 0,
        z1: hallZ - 1,
      })
      put(b, index % 2 ? "lampRoundFloor" : "plant", x, 0)
      x++
    }
  })
  if (width > 0) {
    b.zones.push({
      id: "north-wing",
      kind: "couloir",
      tint: 0xe4d9d3,
      x0: 0,
      x1: width - 1,
      z0: northDepth,
      z1: northDepth,
    })
    const doors = new Set(
      b.zones
        .filter((zone) => zone.kind === "room" && zone.z1 === northDepth - 1)
        .map((zone) => Math.floor((zone.x0 + zone.x1) / 2)),
    )
    let previous = -1
    while (width - 1 - previous > 2) {
      const lampX = [previous + 3, previous + 2, previous + 1].find(
        (candidate) => candidate < width && !doors.has(candidate),
      )
      if (lampX === undefined) break
      put(b, "lampRoundFloor", lampX, northDepth)
      previous = lampX
    }
  }
  b.zones.push({
    id: "hall",
    kind: "hall",
    tint: 0xe7d8c6,
    x0: 0,
    x1: worldWidth - 1,
    z0: hallZ,
    z1: hallZ + 2,
  })
  for (let i = 0; i < worldWidth; i++) put(b, "rugRectangle", i, hallZ + 1)
  const southZ = hallZ + 3
  const southDepth = Math.max(6, ...south.map((group) => dimensions(group).depth))
  b.zones.push({
    id: "jardin",
    kind: "jardin",
    tint: 0x9fcb8c,
    x0: 0,
    x1: 4,
    z0: southZ,
    z1: southZ + southDepth - 1,
  })
  for (let z = southZ; z < southZ + southDepth - 1; z++) put(b, "path", 2, z)
  put(b, "bench", 2, southZ + southDepth - 1)
  put(b, "tree", 0, southZ + 1)
  put(b, "tree", 4, southZ + 1)
  put(b, "flowers", 0, southZ + 3)
  put(b, "flowers", 4, southZ + 3)
  put(b, "flowers", 4, southZ + 4)
  x = 6
  const cafeX = x,
    cafeEnd = x + cafeWidth - 1
  b.zones.push({
    id: "cafe",
    kind: "cafe",
    tint: 0xdaa96d,
    x0: cafeX,
    x1: cafeEnd,
    z0: southZ,
    z1: southZ + 5,
  })
  b.zones.push({
    id: "salon",
    kind: "salon",
    tint: 0xd5876d,
    x0: cafeX,
    x1: cafeEnd,
    z0: southZ + 1,
    z1: southZ + 3,
  })
  put(b, "kitchenCoffeeMachine", cafeEnd, southZ + 1)
  for (let i = 0; i < 6; i++) put(b, "counter", cafeX + i, southZ + 5)
  put(b, "loungeSofa", cafeX, southZ + 1)
  for (const offset of [1, 3, 5]) put(b, "pouf", cafeX + offset, southZ + 2)
  x = cafeEnd + 2
  const boardX = x
  const boardRect = { x0: x, x1: x + 4, z0: southZ, z1: southZ + 5 }
  walls(b, boardRect, true, false)
  b.zones.push({ id: "board", kind: "board", tint: 0xad90c8, ...boardRect })
  put(b, "board", x + 2, southZ + 4)
  put(b, "table", x + 2, southZ + 3)
  x += 6
  south.forEach((group, index) => {
    const d = dimensions(group)
    room(
      b,
      group,
      { x0: x, x1: x + d.width - 1, z0: southZ, z1: southZ + d.depth - 1 },
      false,
      spots,
      north.length + index,
    )
    x += d.width + 1
  })
  // Fill the gaps between southern rooms, leaving the hall and every doorway clear.
  for (const gap of [
    5,
    cafeEnd + 1,
    ...(south.length ? [boardX + 5] : []),
    ...south
      .slice(0, -1)
      .map(
        (_, i) =>
          boardX +
          6 +
          south.slice(0, i + 1).reduce((sum, g) => sum + dimensions(g).width + 1, 0) -
          1,
      ),
  ]) {
    b.zones.push({
      id: `south-corridor-${gap}`,
      kind: "couloir",
      tint: 0xe4d9d3,
      x0: gap,
      x1: gap,
      z0: southZ,
      z1: southZ + southDepth - 1,
    })
    put(b, gap % 2 ? "plant" : "lampRoundFloor", gap, southZ + southDepth - 1)
  }
  const boardCells = [
    { x: boardX + 1, z: southZ + 4 },
    { x: boardX + 3, z: southZ + 4 },
  ]
  const boardOf = new Map<string, Cell>()
  for (const [index, desk] of desks.entries()) {
    const seat = spots.get(desk.terminalId)!
    const lead = desk.ledBy ? boardOf.get(desk.ledBy) : undefined
    const board = lead
      ? lead.x === boardCells[0]!.x
        ? boardCells[1]!
        : boardCells[0]!
      : boardCells[index % 2]!
    boardOf.set(desk.terminalId, board)
    spots.set(desk.terminalId, {
      desk: seat.desk,
      salon: { x: cafeX + (index % 6), z: southZ + 2 + Math.floor(index / 6) },
      cafe: { x: cafeX + (index % 6), z: southZ + 4 - Math.floor(index / 6) },
      board,
    })
  }
  return {
    width: worldWidth,
    depth: southZ + southDepth,
    blocked: b.blocked,
    furniture: b.furniture,
    zones: b.zones,
    spots,
  }
}
