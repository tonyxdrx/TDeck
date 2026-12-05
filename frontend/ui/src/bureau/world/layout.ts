import type { BureauDesk } from "@novadeck/core/bureau"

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
export type Furniture = {
  readonly kind: FurnitureKind
  readonly x: number
  readonly z: number
  readonly rot: 0 | 1 | 2 | 3
}
export type Zone = {
  readonly id: string
  readonly kind: "room" | "salon" | "cafe" | "board"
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

// One room per group: the leader alone, or a leader with the workers it leads. A solo
// desk leads its own room. Workers follow their leader as the desks list orders them.
const roomWidth = 5
const tints = [0xd5876d, 0x7ca4c7, 0xad90c8, 0x6cb7c0, 0xdaa96d, 0x9cb47b] as const

const key = (cell: Cell): string => `${cell.x},${cell.z}`

type Builder = {
  readonly furniture: Furniture[]
  readonly blocked: Set<string>
  readonly zones: Zone[]
}

// Solid props stop walkers; chairs and rugs do not, agents walk onto them.
const solidKinds = (kind: FurnitureKind): boolean => kind !== "chairDesk" && kind !== "rugRectangle"

const put = (
  builder: Builder,
  kind: FurnitureKind,
  x: number,
  z: number,
  rot: 0 | 1 | 2 | 3,
): void => {
  builder.furniture.push({ kind, x, z, rot })
  if (solidKinds(kind)) builder.blocked.add(key({ x, z }))
}

// Wall ring around the room with a one-cell opening in the middle of the south wall.
const walls = (builder: Builder, x0: number, z0: number, z1: number): void => {
  const x1 = x0 + roomWidth - 1
  put(builder, "wallCorner", x0, z0, 0)
  put(builder, "wall", x0 + 1, z0, 0)
  put(builder, "wall", x0 + 2, z0, 0)
  put(builder, "wall", x0 + 3, z0, 0)
  put(builder, "wallCorner", x1, z0, 1)
  for (let z = z0 + 1; z < z1; z++) {
    put(builder, "wall", x0, z, 1)
    put(builder, "wall", x1, z, 1)
  }
  put(builder, "wallCorner", x0, z1, 3)
  put(builder, "wallCorner", x1, z1, 2)
  put(builder, "wallHalf", x0 + 1, z1, 0) // low walls flanking the opening
  put(builder, "wallHalf", x1 - 1, z1, 0)
}

// Rooms fill rows of at most ceil(sqrt(groups)) rooms; one open corridor row runs
// between room rows and one open column runs along the west edge, so every door
// leads somewhere walkable whatever the number of rows.
const roomRects = (
  groups: readonly { readonly id: string; readonly members: readonly BureauDesk[] }[],
): readonly { readonly x0: number; readonly z0: number; readonly rows: number }[] => {
  const span = Math.ceil(Math.sqrt(groups.length))
  const perRow: number[][] = []
  for (let index = 0; index < groups.length; index += span)
    perRow.push(groups.slice(index, index + span).map((group) => group.members.length))
  const rects: { x0: number; z0: number; rows: number }[] = []
  let z = 0
  for (const counts of perRow) {
    const rows = Math.max(...counts.map((count) => Math.ceil(count / 2)))
    counts.forEach((_, column) => rects.push({ x0: 1 + column * roomWidth, z0: z, rows }))
    z += 2 * rows + 3
  }
  return rects
}

// The common band rests under the room rows: salon, cafe and board side by side,
// one open corridor row above so every room door reaches it.
const commonsBand = (
  builder: Builder,
  seats: Map<string, Record<Place, Cell>>,
  desks: readonly BureauDesk[],
  rects: readonly { readonly x0: number; readonly z0: number; readonly rows: number }[],
): { readonly width: number; readonly depth: number } => {
  const commonZ = Math.max(...rects.map((rect) => rect.z0 + 2 * rect.rows + 1)) + 2
  const half = Math.ceil(desks.length / 2)
  const salonWidth = Math.max(4, half + 1)
  // The cafe keeps a table in its middle row, so it grows one cell wider to
  // still offer one distinct standing place per agent.
  const cafeWidth = Math.max(3, half + 2)
  const boardWidth = 3
  const cafeX = salonWidth
  const boardX = salonWidth + cafeWidth
  builder.zones.push(
    {
      id: "salon",
      kind: "salon",
      tint: 0xd5876d,
      x0: 0,
      z0: commonZ,
      x1: salonWidth - 1,
      z1: commonZ + 2,
    },
    {
      id: "cafe",
      kind: "cafe",
      tint: 0xdaa96d,
      x0: cafeX,
      z0: commonZ,
      x1: cafeX + cafeWidth - 1,
      z1: commonZ + 2,
    },
    {
      id: "board",
      kind: "board",
      tint: 0xad90c8,
      x0: boardX,
      z0: commonZ,
      x1: boardX + 2,
      z1: commonZ + 2,
    },
  )
  put(builder, "lampRoundFloor", 0, commonZ, 0)
  put(builder, "loungeSofa", 1, commonZ, 0)
  put(builder, "loungeSofa", 2, commonZ, 0)
  put(builder, "plant", salonWidth - 1, commonZ, 0)
  put(builder, "rugRectangle", 3, commonZ + 1, 0)
  put(builder, "tableCoffee", 2, commonZ + 1, 0)
  put(builder, "table", cafeX + 1, commonZ + 1, 0)
  put(builder, "kitchenCoffeeMachine", cafeX + cafeWidth - 1, commonZ, 0)
  put(builder, "board", boardX + 1, commonZ, 0)

  // Resting seats along the salon and cafe rows, taken in reading order; the
  // two board places sit in front of the board and alternate by desk.
  const salonCells: Cell[] = []
  for (const z of [commonZ + 1, commonZ + 2])
    for (let x = 0; x < salonWidth; x++)
      if (!builder.blocked.has(key({ x, z }))) salonCells.push({ x, z })
  const cafeCells: Cell[] = []
  for (const z of [commonZ + 1, commonZ + 2])
    for (let x = cafeX; x < cafeX + cafeWidth; x++)
      if (!builder.blocked.has(key({ x, z }))) cafeCells.push({ x, z })
  const boardCells: Cell[] = [
    { x: boardX, z: commonZ + 1 },
    { x: boardX + 2, z: commonZ + 1 },
  ]
  // At the board a worker faces the wall next to its lead, never on the same
  // place: everyone with a lead takes the opposite place from them.
  const boardOf = new Map<string, Cell>()
  desks.forEach((desk, index) => {
    const seat = seats.get(desk.terminalId)
    if (!seat) return
    const leadPlace = desk.ledBy ? boardOf.get(desk.ledBy) : undefined
    const place = leadPlace
      ? leadPlace.x === boardCells[0]!.x && leadPlace.z === boardCells[0]!.z
        ? boardCells[1]!
        : boardCells[0]!
      : boardCells[index % boardCells.length]!
    boardOf.set(desk.terminalId, place)
    seats.set(desk.terminalId, {
      desk: seat.desk,
      salon: salonCells[index] ?? salonCells[salonCells.length - 1]!,
      cafe: cafeCells[index] ?? cafeCells[cafeCells.length - 1]!,
      board: place,
    })
  })
  // The island keeps whichever side is wider (one extra walkable column east of
  // the widest room row).
  const roomsWidth = Math.max(...rects.map((rect) => rect.x0 + roomWidth + 1))
  return { width: Math.max(roomsWidth, boardX + boardWidth), depth: commonZ + 3 }
}

export const worldLayout = (desks: readonly BureauDesk[]): WorldLayout => {
  if (desks.length > 12) throw new RangeError("Le monde accueille de 0 à 12 agents")
  if (desks.length === 0)
    return { width: 0, depth: 0, blocked: new Set(), furniture: [], zones: [], spots: new Map() }

  const ordered = desks.map((desk) => ({
    desk,
    group: desk.role === "ouvrier" ? (desk.ledBy ?? desk.terminalId) : desk.terminalId,
  }))
  const ids: string[] = []
  for (const entry of ordered) if (!ids.includes(entry.group)) ids.push(entry.group)
  const groups = ids.map((id) => ({
    id,
    members: ordered.filter((entry) => entry.group === id).map((entry) => entry.desk),
  }))

  const builder: Builder = { furniture: [], blocked: new Set(), zones: [] }
  const spots = new Map<string, Record<Place, Cell>>()
  const rects = roomRects(groups)
  rects.forEach((rect, index) => {
    const group = groups[index]!
    const x0 = rect.x0
    const z1 = rect.z0 + 2 * rect.rows + 1
    walls(builder, x0, rect.z0, z1)
    group.members.forEach((member, place) => {
      const x = x0 + 1 + 2 * (place % 2)
      const z = rect.z0 + 1 + 2 * Math.floor(place / 2)
      put(builder, "desk", x, z, 0)
      put(builder, "computer", x, z, 0)
      const seat = { x, z: z + 1 }
      put(builder, "chairDesk", seat.x, seat.z, 2)
      spots.set(member.terminalId, {
        desk: seat,
        salon: { x: 0, z: 0 },
        cafe: { x: 0, z: 0 },
        board: { x: 0, z: 0 },
      })
    })
    // A plant stands in the south-east front corner once every chair is down,
    // so it can never land on a seat placed later in the same room.
    const front = rect.z0 + 2 * rect.rows
    const corner = { x: x0 + 3, z: front }
    const taken =
      builder.blocked.has(key(corner)) ||
      builder.furniture.some((item) => item.x === corner.x && item.z === corner.z)
    if (!taken) put(builder, "plant", corner.x, corner.z, 0)
    builder.zones.push({
      id: group.id,
      kind: "room",
      tint: tints[index % tints.length]!,
      x0,
      z0: rect.z0,
      x1: x0 + roomWidth - 1,
      z1,
    })
  })

  const world = commonsBand(builder, spots, desks, rects)
  return {
    width: world.width,
    depth: world.depth,
    blocked: builder.blocked,
    furniture: builder.furniture,
    zones: builder.zones,
    spots,
  }
}
