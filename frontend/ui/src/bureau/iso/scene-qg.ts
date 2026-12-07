import { createElement } from "react"

import type { QgOptions } from "./bureau-data"
import { agent, type CreaturePose } from "./creatures"
import {
  aquarium,
  arcade,
  beanbag,
  coffeeMachine,
  cups,
  gardenSky,
  lamp,
  rug,
  server,
  shelf,
} from "./decor"
import {
  bubble,
  chair,
  desk as drawDesk,
  flowers,
  plant,
  room,
  sign,
  tree,
  wframe,
} from "./furniture"
import { B, createIso, type Iso, shade, wallX, wallY } from "./iso"
import { CREATURE_COLOR, DECOR, LABEL, ROOM, STATE, THEME, WALL_BAND } from "./palette"
import type { RoomFrame } from "./zoom"

export const roomFrames = (opts?: QgOptions): RoomFrame[] => {
  const cols = opts?.extraCols ?? { rech: 0, page: 0, oll: 0 }
  const rech = cols.rech * 2.6,
    page = cols.page * 2.6,
    oll = cols.oll * 2.6
  const extra = opts?.extraRooms ?? []
  const upper = rech + page + extra.reduce((sum, r) => sum + 10.2 + r.extraCols * 2.6, 0)
  return [
    {
      id: "rech",
      name: "Pôle Recherche",
      color: ROOM.rech.sign,
      x: 0,
      y: 0,
      w: 8.8 + rech,
      d: 6.6,
    },
    {
      id: "chef",
      name: "Bureau du chef",
      color: ROOM.chef.sign,
      x: 10.6 + rech,
      y: 1.6,
      w: 5.2,
      d: 4.8,
    },
    {
      id: "page",
      name: "Pôle Page",
      color: ROOM.page.sign,
      x: 17.6 + rech,
      y: 0,
      w: 8.4 + page,
      d: 6.6,
    },
    ...extra.map((r, i) => ({
      id: `extra-${i}`,
      name: `Pôle ${r.subtitle}`,
      color: ROOM[r.color].sign,
      x: r.x,
      y: 0,
      w: 8.4 + r.extraCols * 2.6,
      d: 6.6,
    })),
    { id: "cafe", name: "Café · Salon", color: ROOM.cafe.sign, x: 6.8, y: 10.4, w: 7.4, d: 6.4 },
    { id: "reun", name: "Réunion", color: ROOM.reun.sign, x: 15.2 + rech, y: 10.4, w: 4.4, d: 4 },
    {
      id: "oll",
      name: "Pôle Ollama",
      color: ROOM.oll.sign,
      x: 20.4 + upper,
      y: 10.4,
      w: 5.6 + oll,
      d: 7.2,
    },
  ]
}

export type QgAgentState = keyof typeof STATE
export type QgAgentModel = keyof typeof CREATURE_COLOR
export type QgPose = Exclude<CreaturePose, null>

export type QgAgent = {
  id: string
  slot?: string
  name: string
  model: QgAgentModel
  state: QgAgentState
  x: number
  y: number
  seat?: boolean
  task?: string
  pose?: QgPose
  ldy?: number
}

export type AgentRenderer = (s: Iso, agent: QgAgent, dark: boolean) => void

const translated = (s: Iso, dx: number): Iso => {
  if (!dx) return s
  return {
    ...s,
    P: (x, y, z) => s.P(x + dx, y, z),
    poly: (points, fill, stroke, op, sw) =>
      s.poly(
        points.map(([x, y, z]) => (z === undefined ? [x + dx, y] : [x + dx, y, z])),
        fill,
        stroke,
        op,
        sw,
      ),
    floor: (x, y, w, d, fill, stroke, z, to) => s.floor(x + dx, y, w, d, fill, stroke, z, to),
    boxSvg: (x, y, z, w, d, h, top, left, right, op, stroke) =>
      s.boxSvg(x + dx, y, z, w, d, h, top, left, right, op, stroke),
    box: (x, y, z, w, d, h, top, left, right, key, op, stroke) =>
      s.box(
        x + dx,
        y,
        z,
        w,
        d,
        h,
        top,
        left,
        right,
        key === undefined ? undefined : key + dx,
        op,
        stroke,
      ),
    add: (key, svg, bb) => s.add(key + dx, svg, bb ? [bb[0] + dx, bb[1], bb[2] + dx, bb[3]] : bb),
  }
}

export const DEMO_QG: readonly QgAgent[] = [
  {
    id: "quartz",
    name: "quartz",
    model: "Antigravity",
    state: "travaille",
    x: 1.75,
    y: 1.4,
    task: "PRIX RAM · 7/10",
  },
  { id: "aster", name: "aster", model: "Claude", state: "travaille", x: 4.55, y: 1.4 },
  { id: "thorn", name: "thorn", model: "Codex", state: "attend", x: 7.25, y: 1.4 },
  { id: "lumen", name: "lumen", model: "Kimi", state: "travaille", x: 1.65, y: 4.2 },
  {
    id: "plume",
    name: "plume",
    model: "Claude",
    state: "travaille",
    x: 13.2,
    y: 2.4,
    task: "Relecture R1",
  },
  {
    id: "cinder",
    name: "cinder",
    model: "Codex",
    state: "attend",
    x: 19.15,
    y: 1.4,
    task: "Attend ta réponse",
  },
  {
    id: "rook",
    name: "rook",
    model: "Claude",
    state: "fini",
    x: 21.85,
    y: 0.85,
    seat: false,
    pose: "armsup",
    ldy: -12,
  },
  { id: "egret", name: "egret", model: "GLM", state: "bloque", x: 24.45, y: 1.4, pose: "headhand" },
  { id: "xenon", name: "xenon", model: "MiniMax", state: "repos", x: 9.2, y: 13.9 },
  { id: "kimi", name: "kimi", model: "Kimi", state: "repos", x: 21.55, y: 11.2 },
  { id: "mist", name: "mist", model: "GLM", state: "bloque", x: 24.25, y: 11.2 },
  { id: "maxi", name: "maxi", model: "MiniMax", state: "attend", x: 21.55, y: 13.8 },
  { id: "spark", name: "spark", model: "DeepSeek", state: "repos", x: 24.25, y: 13.8 },
]

const GARDEN_STONES: readonly [number, number][] = [
  [5.2, 10.4],
  [4.4, 11.4],
  [3.6, 12.5],
  [3.0, 13.7],
  [2.6, 15.0],
  [2.4, 16.3],
]

const POSTIT_COLORS = [
  DECOR.flowerYellow,
  DECOR.postitGreen,
  DECOR.postitPink,
  DECOR.postitBlue,
  DECOR.rugChefLight,
  DECOR.rugRechLight,
] as const

const REUNION_STOOLS: readonly [number, number, string][] = [
  [16.4, 11.0, DECOR.bookGreen],
  [17.4, 11.0, DECOR.bookAmber],
  [18.4, 11.0, WALL_BAND.page],
  [16.4, 13.0, DECOR.sofaSeat],
  [17.4, 13.0, WALL_BAND.rech],
  [18.4, 13.0, DECOR.bookRed],
]

const defaultRenderAgent: AgentRenderer = (s, a, dark) => {
  agent(s, a.x, a.y, a.name, a.model, a.state, {
    seat: a.seat,
    pose: a.pose,
    dark,
    task: a.task,
    ldy: a.ldy,
  })
}

export const buildQG = (
  dark: boolean,
  data: readonly QgAgent[] = DEMO_QG,
  renderAgent: AgentRenderer = defaultRenderAgent,
  opts?: QgOptions,
): Iso => {
  const root = createIso()
  const desk = (...args: Parameters<typeof drawDesk>): void => {
    drawDesk(...args)
    if (opts && args[4] === STATE.travaille.color) {
      const screen = args[0].items.at(-1)
      if (screen)
        screen.svg = createElement(
          "g",
          { className: "cr-screen", "data-room": root.room },
          screen.svg,
        )
    }
  }
  let s = root
  const extra = opts?.extraCols ?? { rech: 0, page: 0, oll: 0 }
  const rechWidth = extra.rech * 2.6
  const pageWidth = extra.page * 2.6
  const ollWidth = extra.oll * 2.6
  const roomsWidth = (opts?.extraRooms ?? []).reduce(
    (sum, extraRoom) => sum + 10.2 + extraRoom.extraCols * 2.6,
    0,
  )
  const upperWidth = rechWidth + pageWidth + roomsWidth
  const lowerWidth = upperWidth + ollWidth
  const T = dark ? THEME.dark : THEME.light
  const byId = new Map(data.map((a) => [a.id, a]))
  const occupant = (id: string): QgAgent | undefined => {
    if (!opts) return byId.get(id)
    return data.find((a) => a.slot === id)
  }
  const putAgent = (id: string): void => {
    const a = occupant(id)
    if (a) renderAgent(root, a, dark)
  }

  s.base.push(
    createElement(
      "defs",
      null,
      createElement(
        "radialGradient",
        { id: "glow" },
        createElement("stop", { offset: "0", stopColor: DECOR.frameGold, stopOpacity: "0.55" }),
        createElement("stop", { offset: "1", stopColor: DECOR.frameGold, stopOpacity: "0" }),
      ),
    ),
  )

  // Sol jardin sous tout le bâtiment
  s.base.push(
    s.boxSvg(
      -0.6,
      -0.6,
      -0.7,
      27.2 + lowerWidth,
      18.8,
      0.3,
      T.grass,
      shade(T.grass, 0.8),
      shade(T.grass, 0.65),
    ),
  )

  // Dalles en L
  s.base.push(
    s.boxSvg(0, 0, -0.4, 26 + upperWidth, 9.6, 0.4, T.slab_top, T.slab, shade(T.slab, 0.85)),
  )
  s.base.push(
    s.boxSvg(6, 9.6, -0.4, 20 + lowerWidth, 8, 0.4, T.slab_top, T.slab, shade(T.slab, 0.85)),
  )
  s.floor(0, 0, 26 + upperWidth, 9.6, T.corr)
  s.floor(6, 9.6, 20 + lowerWidth, 8, T.corr)

  // Pierres du jardin + fleurs
  for (const [gx, gy] of GARDEN_STONES) {
    s.base.push(
      s.poly(
        [
          [gx, gy, -0.39],
          [gx + 0.7, gy, -0.39],
          [gx + 0.7, gy + 0.6, -0.39],
          [gx, gy + 0.6, -0.39],
        ],
        dark ? DECOR.stoneDark : DECOR.stoneLight,
      ),
    )
  }
  flowers(s, 0.6, 10.6)
  flowers(s, 3.8, 15.6)

  // Tapis du couloir principal
  rug(
    s,
    0.6,
    7.6,
    24.8 + upperWidth,
    0.9,
    dark ? DECOR.runnerDark : DECOR.flowerRed,
    dark ? DECOR.flowerRed : DECOR.runnerBorderLight,
  )

  // Murs extérieurs arrière + fenêtres + cadres
  wallX(s, 0, 26 + upperWidth, 0, 1.6, T.wall, false, -10)
  wallY(s, 0, 9.6, 0, 1.6, T.wall, false, -10)
  for (const x0 of [9.6 + rechWidth, 16.4 + rechWidth]) {
    s.add(
      -9,
      s.poly(
        [
          [x0, 0.08, 0.5],
          [x0 + 0.7, 0.08, 0.5],
          [x0 + 0.7, 0.08, 1.3],
          [x0, 0.08, 1.3],
        ],
        DECOR.windowFill,
        DECOR.windowStroke,
      ),
    )
  }
  for (const y0 of [7.2]) {
    s.add(
      -9,
      s.poly(
        [
          [0.08, y0, 0.5],
          [0.08, y0 + 1.4, 0.5],
          [0.08, y0 + 1.4, 1.3],
          [0.08, y0, 1.3],
        ],
        DECOR.windowFill,
        DECOR.windowStroke,
      ),
    )
  }
  wframe(
    s,
    10.6 + rechWidth,
    0.09,
    11.6 + rechWidth,
    0.09,
    0.55,
    0.6,
    DECOR.frameGold,
    DECOR.flowerPink,
  )
  wframe(
    s,
    13.6 + rechWidth,
    0.09,
    15.2 + rechWidth,
    0.09,
    0.55,
    0.6,
    THEME.light.wall,
    ROOM.reun.wall,
  )

  // Pièces séparées par couloirs
  root.room = "rech"
  room(s, 0, 0, 8.8 + rechWidth, 6.6, T.rech, ROOM.rech.wall, {
    frontDoors: [[3.6, 5.0]],
    rightDoors: [[4.6, 5.8]],
    back: false,
    left: false,
  })
  root.room = "chef"
  room(translated(s, rechWidth), 10.6, 1.6, 5.2, 4.8, T.chef, ROOM.chef.wall, {
    frontDoors: [[12.6, 13.8]],
    glass: true,
  })
  root.room = "page"
  room(translated(s, rechWidth), 17.6, 0, 8.4 + pageWidth, 6.6, T.page, ROOM.page.wall, {
    frontDoors: [[20.4, 21.8]],
    right: false,
    back: false,
  })
  root.room = "cafe"
  room(s, 6.8, 10.4, 7.4, 6.4, T.cafe, ROOM.cafe.wall, {
    front: false,
    right: false,
  })
  root.room = "reun"
  room(translated(s, rechWidth), 15.2, 10.4, 4.4, 4.0, T.reun, ROOM.reun.wall, {
    frontDoors: [[16.8, 18]],
  })
  root.room = "oll"
  room(translated(s, upperWidth), 20.4, 10.4, 5.6 + ollWidth, 7.2, T.oll, ROOM.oll.wall, {
    right: false,
    front: false,
    frontDoors: [],
  })
  root.room = undefined
  translated(s, rechWidth).floor(15.2, 15.0, 4.4, 2.6, T.nook)

  // Bandeaux muraux
  for (const [a, b, c] of [
    [0, 8.8 + rechWidth, WALL_BAND.rech],
    [17.6 + rechWidth, 26 + rechWidth + pageWidth, WALL_BAND.page],
  ] as const) {
    root.room = a === 0 ? "rech" : "page"
    s.add(
      -9.5,
      s.poly(
        [
          [a, 0.08, 1.25],
          [b, 0.08, 1.25],
          [b, 0.08, 1.45],
          [a, 0.08, 1.45],
        ],
        c,
      ),
    )
  }
  root.room = "rech"
  s.add(
    -9.5,
    s.poly(
      [
        [0.08, 0, 1.25],
        [0.08, 6.6, 1.25],
        [0.08, 6.6, 1.45],
        [0.08, 0, 1.45],
      ],
      WALL_BAND.rech,
    ),
  )

  // Recherche
  root.room = "rech"
  rug(
    s,
    1.0,
    3.0,
    5.4,
    2.6,
    dark ? DECOR.rugRechDark : DECOR.rugRechLight,
    dark ? ROOM.rech.wall : ROOM.rech.sign,
  )
  wframe(s, 2.6, 0.09, 4.8, 0.09, 0.45, 0.75, THEME.light.wall)
  for (let i = 0; i < POSTIT_COLORS.length; i++) {
    const col = i % 3
    const row = Math.trunc(i / 3)
    s.add(
      -8.8,
      s.poly(
        [
          [2.8 + col * 0.66, 0.1, 0.85 - row * 0.28],
          [3.2 + col * 0.66, 0.1, 0.85 - row * 0.28],
          [3.2 + col * 0.66, 0.1, 1.08 - row * 0.28],
          [2.8 + col * 0.66, 0.1, 1.08 - row * 0.28],
        ],
        POSTIT_COLORS[i]!,
      ),
    )
  }
  wframe(s, 0.09, 1.0, 0.09, 2.4, 0.5, 0.7, THEME.light.wall, ROOM.reun.wall)
  for (const [x, y, w, id, st] of [
    [0.8, 1.4, 1.9, "quartz", "travaille"],
    [3.9, 1.4, 1.3, "aster", "travaille"],
    [6.6, 1.4, 1.3, "thorn", "attend"],
  ] as const) {
    const ax = x + w / 2
    chair(s, ax, y, dark, !opts || occupant(id) ? DECOR.chairRech : DECOR.chairEmpty)
    putAgent(id)
    desk(
      s,
      x,
      y,
      dark,
      opts
        ? occupant(id)
          ? STATE[occupant(id)!.state].color
          : DECOR.laptopBaseLight
        : STATE[st].color,
      w,
      T.wood,
    )
  }
  if (!opts) bubble(s, 7.25, 1.4, "?", STATE.attend.color)
  for (const [x, y, id, st] of [
    [1.0, 4.2, "lumen", "travaille"],
    [3.9, 4.2, "rech-empty", null],
  ] as const) {
    const current = occupant(id)
    chair(s, x + 0.65, y, dark, (opts ? current : st) ? DECOR.chairRech : DECOR.chairEmpty)
    putAgent(id)
    desk(
      s,
      x,
      y,
      dark,
      opts
        ? current
          ? STATE[current.state].color
          : DECOR.laptopBaseLight
        : st
          ? STATE[st].color
          : DECOR.laptopBaseLight,
      1.3,
      T.wood,
    )
  }
  for (let i = 0; i < extra.rech * 2; i++) {
    const x = 9.2 + Math.floor(i / 2) * 2.6
    const y = 1.4 + (i % 2) * 2.8
    const id = `rech-extra-${i}`
    const current = occupant(id)
    chair(s, x + 0.65, y, dark, current ? DECOR.chairRech : DECOR.chairEmpty)
    putAgent(id)
    desk(s, x, y, dark, current ? STATE[current.state].color : DECOR.laptopBaseLight, 1.3, T.wood)
  }
  shelf(s, 6.9, 4.6, dark)
  plant(s, 8.3 + rechWidth, 0.5, 1.2, dark)
  lamp(s, 6.4, 3.2, dark)
  beanbag(s, 8.1, 6.0, DECOR.flowerPink)

  // Chef
  root.room = "chef"
  s = translated(root, rechWidth)
  rug(s, 11.2, 3.8, 3.8, 2.2, dark ? DECOR.rugChefDark : DECOR.rugChefLight, ROOM.chef.sign)
  chair(s, 13.2, 2.4, dark, !opts || occupant("plume") ? DECOR.chairChef : DECOR.chairEmpty)
  putAgent("plume")
  desk(
    s,
    12.3,
    2.4,
    dark,
    opts
      ? occupant("plume")
        ? STATE[occupant("plume")!.state].color
        : DECOR.laptopBaseLight
      : STATE.travaille.color,
    1.8,
    DECOR.deskChefWood,
  )
  B(s, 11.2, 4.4, 0, 0.8, 0.8, 0.45, ROOM.chef.wall)
  B(s, 14.0, 4.4, 0, 0.8, 0.8, 0.45, ROOM.chef.wall)
  plant(s, 15.3, 2.0, 1.1, dark)

  // Décor couloir
  root.room = undefined
  plant(s, 9.7, 0.6, 1.0, dark)
  plant(s, 16.7, 0.6, 1.0, dark)
  lamp(s, 9.7, 5.6, dark)
  lamp(s, 16.7, 5.6, dark)

  // Page
  root.room = "page"
  for (const [x, y, w, id, st] of [
    [18.2, 1.4, 1.9, "cinder", "attend"],
    [21.2, 1.4, 1.3, "rook", "fini"],
    [23.8, 1.4, 1.3, "egret", "bloque"],
  ] as const) {
    const ax = x + w / 2
    chair(s, ax, y, dark, !opts || occupant(id) ? DECOR.chairPage : DECOR.chairEmpty)
    putAgent(id)
    desk(
      s,
      x,
      y,
      dark,
      opts
        ? occupant(id)
          ? STATE[occupant(id)!.state].color
          : DECOR.laptopBaseLight
        : STATE[st].color,
      w,
      T.wood,
    )
  }
  if (!opts) bubble(s, 24.45, 1.4, "!", STATE.bloque.color)
  for (const [x, y, id] of [
    [21.2, 4.2, "page-empty-1"],
    [23.8, 4.2, "page-empty-2"],
  ] as const) {
    const current = occupant(id)
    chair(s, x + 0.65, y, dark, current ? DECOR.chairPage : DECOR.chairEmpty)
    putAgent(id)
    desk(s, x, y, dark, current ? STATE[current.state].color : DECOR.laptopBaseLight, 1.3, T.wood)
  }
  for (let i = 0; i < extra.page * 2; i++) {
    const x = 26.4 + Math.floor(i / 2) * 2.6
    const y = 1.4 + (i % 2) * 2.8
    const id = `page-extra-${i}`
    const current = occupant(id)
    chair(s, x + 0.65, y, dark, current ? DECOR.chairPage : DECOR.chairEmpty)
    putAgent(id)
    desk(s, x, y, dark, current ? STATE[current.state].color : DECOR.laptopBaseLight, 1.3, T.wood)
  }
  server(s, 18.2, 4.6, dark)
  server(s, 19.0, 4.6, dark)
  plant(s, 25.5 + pageWidth, 6.1, 1.1, dark)

  for (const [roomIndex, extraRoom] of (opts?.extraRooms ?? []).entries()) {
    root.room = `extra-${roomIndex}`
    const r = translated(root, extraRoom.x - 17.6)
    const color = ROOM[extraRoom.color]
    room(r, 17.6, 0, 8.4 + extraRoom.extraCols * 2.6, 6.6, T[extraRoom.color], color.wall, {
      frontDoors: [[20.4, 21.8]],
      back: true,
    })
    const coords: [number, number, number][] = [
      [18.2, 1.4, 1.9],
      [21.2, 1.4, 1.3],
      [23.8, 1.4, 1.3],
      [21.2, 4.2, 1.3],
      [23.8, 4.2, 1.3],
    ]
    for (let i = 0; i < extraRoom.extraCols * 2; i++)
      coords.push([26.4 + Math.floor(i / 2) * 2.6, 1.4 + (i % 2) * 2.8, 1.3])
    coords.forEach(([x, y, w], index) => {
      const current = occupant(`extra-room-${roomIndex}-${index}`)
      chair(r, x + w / 2, y, dark, current ? DECOR.chairPage : DECOR.chairEmpty)
      if (current) renderAgent(root, current, dark)
      desk(r, x, y, dark, current ? STATE[current.state].color : DECOR.laptopBaseLight, w, T.wood)
    })
    server(r, 18.2, 4.6, dark)
    server(r, 19.0, 4.6, dark)
    plant(r, 25.5 + extraRoom.extraCols * 2.6, 6.1, 1.1, dark)
    sign(r, 24.6 + extraRoom.extraCols * 2.6, 6.1, "PÔLE", color.sign, extraRoom.subtitle)
  }

  // Café
  root.room = "cafe"
  s = root
  rug(s, 7.6, 12.8, 4.4, 3.0, dark ? DECOR.runnerDark : DECOR.rugCafeLight, STATE.bloque.color)
  B(s, 7.2, 10.7, 0, 2.8, 0.65, 0.55, DECOR.chairChef)
  B(s, 7.5, 10.8, 0.55, 0.45, 0.4, 0.45, LABEL.light.fg)
  coffeeMachine(s, 7.5, 10.8, 0.55)
  cups(s, 8.6, 11.05, 0.55)
  B(s, 10.3, 10.6, 0, 0.7, 0.6, 1.3, LABEL.light.border)
  arcade(s, 13.3, 10.7)
  B(s, 8.0, 13.2, 0, 2.4, 0.35, 0.75, ROOM.cafe.sign, 21.4)
  B(s, 8.0, 13.55, 0, 2.4, 0.8, 0.32, DECOR.sofaSeat, 21.5)
  if (!opts) putAgent("xenon")
  B(s, 8.5, 14.8, 0, 1.4, 0.7, 0.25, dark ? DECOR.coffeeTableDark : DECOR.frameGold)
  B(s, 12.0, 13.0, 0, 0.9, 0.9, 0.45, dark ? DECOR.chairDefault : THEME.light.wall)
  B(s, 12.1, 12.2, 0, 0.36, 0.36, 0.32, DECOR.tableGreen)
  B(s, 11.2, 13.1, 0, 0.36, 0.36, 0.32, WALL_BAND.page)
  beanbag(s, 12.6, 15.6, DECOR.beanbagLime)
  plant(s, 7.2, 16.4, 1.2, dark)
  plant(s, 13.8, 16.4, 1.0, dark)

  // Réunion
  root.room = "reun"
  s = translated(root, rechWidth)
  B(s, 15.9, 11.4, 0, 2.8, 1.2, 0.42, dark ? LABEL.dark.border : THEME.light.wall)
  for (const [cx, cy, c] of REUNION_STOOLS) {
    B(s, cx - 0.2, cy - 0.2, 0, 0.4, 0.4, 0.3, c)
  }
  wframe(s, 15.6, 10.49, 19.2, 10.49, 0.5, 0.6, DECOR.frameDark, DECOR.frameCyan)

  // Coin détente
  root.room = undefined
  beanbag(s, 16.2, 16.2, DECOR.frameCyan)
  beanbag(s, 17.6, 16.6, DECOR.flowerPink)
  plant(s, 19.2, 15.4, 1.2, dark)
  lamp(s, 15.6, 15.4, dark)

  // Ollama
  root.room = "oll"
  s = translated(root, upperWidth)
  for (const [x, y, id, st] of [
    [20.9, 11.2, "kimi", "repos"],
    [23.6, 11.2, "mist", "bloque"],
    [20.9, 13.8, "maxi", "attend"],
    [23.6, 13.8, "spark", "repos"],
  ] as const) {
    chair(s, x + 0.65, y, dark, !opts || occupant(id) ? DECOR.chairOll : DECOR.chairEmpty)
    putAgent(id)
    desk(
      s,
      x,
      y,
      dark,
      opts
        ? occupant(id)
          ? STATE[occupant(id)!.state].color
          : DECOR.laptopBaseLight
        : STATE[st].color,
      1.3,
      T.wood,
    )
  }
  for (let i = 0; i < extra.oll * 2; i++) {
    const x = 26.2 + Math.floor(i / 2) * 2.6
    const y = 11.2 + (i % 2) * 2.6
    const id = `oll-extra-${i}`
    const current = occupant(id)
    chair(s, x + 0.65, y, dark, current ? DECOR.chairOll : DECOR.chairEmpty)
    putAgent(id)
    desk(s, x, y, dark, current ? STATE[current.state].color : DECOR.laptopBaseLight, 1.3, T.wood)
  }
  aquarium(s, 21.0, 16.2)
  plant(s, 25.4 + ollWidth, 16.9, 1.1, dark)

  // Jardin
  root.room = undefined
  s = root
  tree(s, 1.2, 10.8, 1.3, dark)
  tree(s, 4.6, 16.6, 1.5, dark)
  tree(s, 0.9, 15.8, 1.1, dark)
  B(s, 2.6, 12.2, -0.4, 1.4, 0.5, 0.35, DECOR.chairChef)
  gardenSky(s, dark)

  // Panneaux
  root.room = "rech"
  sign(
    s,
    2.0 + rechWidth / 2,
    6.1,
    `PÔLE RECHERCHE${opts?.overflow.rech ? ` +${opts.overflow.rech}` : ""}`,
    ROOM.rech.sign,
    opts?.subtitles.rech ?? "Antigravity",
  )
  root.room = "chef"
  sign(
    translated(s, rechWidth),
    13.2,
    6.1,
    "BUREAU DU CHEF",
    ROOM.chef.sign,
    opts?.subtitles.chef ?? "Claude",
  )
  root.room = "page"
  sign(
    translated(s, rechWidth + pageWidth),
    24.6,
    6.1,
    `PÔLE PAGE${opts?.overflow.page ? ` +${opts.overflow.page}` : ""}`,
    ROOM.page.sign,
    opts?.subtitles.page ?? "Codex",
  )
  root.room = "cafe"
  sign(s, 10.4, 16.6, "CAFÉ · SALON", ROOM.cafe.sign)
  root.room = "reun"
  sign(translated(s, rechWidth), 17.4, 14.2, "RÉUNION", ROOM.reun.sign)
  root.room = "oll"
  sign(
    translated(s, lowerWidth),
    23.2,
    17.2,
    `PÔLE OLLAMA${opts?.overflow.oll ? ` +${opts.overflow.oll}` : ""}`,
    ROOM.oll.sign,
    opts?.subtitles.oll ?? "Kimi · GLM · MiniMax · DeepSeek",
  )
  root.room = undefined
  sign(s, 1.8, 14.4, "JARDIN", ROOM.jardin.sign)

  return s
}
