/** Seul fichier autorisé à contenir des couleurs littérales pour Bureau V3. */

export const FONT_FAMILY = "Inter, system-ui, sans-serif"

export const PAGE_BG = {
  light: "#F7F8FA",
  dark: "#0E131A",
} as const

export const THEME = {
  light: {
    grass: "#9BE38B",
    grass2: "#7ED07A",
    slab_top: "#F6F1E8",
    slab: "#D3C7B4",
    wall: "#FFFFFF",
    corr: "#F1E8D8",
    rech: "#D8CCFF",
    chef: "#FFD8A6",
    page: "#BDE3FF",
    reun: "#BDF2D2",
    cafe: "#FFD9A3",
    oll: "#BFF3EC",
    nook: "#FDE2F3",
    wood: "#F5D0A9",
  },
  dark: {
    grass: "#1F4D2E",
    grass2: "#173D24",
    slab_top: "#1A2230",
    slab: "#0F151D",
    wall: "#263042",
    corr: "#1C2431",
    rech: "#2A2348",
    chef: "#3A2A1A",
    page: "#16304A",
    reun: "#173A2C",
    cafe: "#3B2617",
    oll: "#123A3A",
    nook: "#3A1D33",
    wood: "#6B5040",
  },
} as const

export const STATE = {
  travaille: { color: "#2563EB", label: "Travaille", symbol: "⌨" },
  attend: { color: "#D97706", label: "Attend l'utilisateur", symbol: "⌛" },
  repos: { color: "#64748B", label: "Repos", symbol: "☕" },
  fini: { color: "#16A34A", label: "A fini", symbol: "✓" },
  bloque: { color: "#DC2626", label: "Bloqué / Erreur", symbol: "×" },
} as const

export const CREATURE_COLOR = {
  Claude: "#FF7A2F",
  Codex: "#5A6FD6",
  Antigravity: "#B45CFF",
  Kimi: "#12C2B0",
  GLM: "#6CC417",
  MiniMax: "#FFC21A",
  DeepSeek: "#5B5BFF",
  Ollama: "#A0A7B4",
} as const

export const LABEL = {
  light: {
    bg: "#FFFFFF",
    fg: "#111827",
    muted: "#6B7280",
    border: "#E5E7EB",
  },
  dark: {
    bg: "#1E2633",
    fg: "#F3F4F6",
    muted: "#9AA4B2",
    border: "#334155",
  },
} as const

export const ROOM = {
  rech: { wall: "#A78BFA", sign: "#7C3AED" },
  chef: { wall: "#FB923C", sign: "#EA580C" },
  page: { wall: "#60A5FA", sign: "#2563EB" },
  cafe: { wall: "#FB923C", sign: "#DB2777" },
  reun: { wall: "#34D399", sign: "#059669" },
  oll: { wall: "#2DD4BF", sign: "#0D9488" },
  jardin: { sign: "#15803D" },
} as const

export const WALL_BAND = {
  rech: "#8B5CF6",
  chef: "#F97316",
  page: "#3B82F6",
} as const

export const DECOR = {
  whiteShort: "#fff",
  floorStroke: "#00000018",

  // Vitres (iso.py wall_x / wall_y)
  glassTop: "#ffffff",
  glassLeft: "#bfe3f5",
  glassRight: "#a9d6ee",
  glassStroke: "#7fb7d6",

  // Bureau & chaise (iso.py)
  deskWoodLight: "#D9B98C",
  deskWoodDark: "#7A6A55",
  laptopBaseLight: "#CBD5E1",
  laptopLid: "#94A3B8",
  laptopLidRight: "#7C8798",
  chairDefault: "#475569",
  chairEmpty: "#A1A1AA",
  chairRech: "#6D28D9",
  chairChef: "#B45309",
  chairPage: "#1D4ED8",
  chairOll: "#0F766E",
  deskChefWood: "#C2410C",

  // Plante & arbre (iso.py, genG.py)
  potLight: "#B7774A",
  potDark: "#8A5A3A",
  plantMid: "#2F9E5B",
  plantLight: "#43B86E",
  plantDark: "#258A4C",
  trunk: "#7C4A2D",
  treeMid: "#22A35A",
  treeLight: "#3CC774",
  treeDark: "#178A48",

  // Jardin, dalles, fenêtres (genG.py)
  stoneLight: "#E7E0D2",
  stoneDark: "#3B4556",
  flowerPink: "#F472B6",
  flowerYellow: "#FDE047",
  flowerRed: "#F87171",
  windowFill: "#BFE0F2",
  windowStroke: "#9CC7DF",

  // Tapis & cadres (genG.py, genF.py)
  runnerDark: "#7F1D1D",
  runnerBorderLight: "#FECACA",
  rugRechLight: "#C4B5FD",
  rugRechDark: "#3B2F6B",
  rugChefLight: "#FDBA74",
  rugChefDark: "#7C2D12",
  rugCafeLight: "#FCA5A5",
  frameStroke: "#1F2937",
  frameGold: "#FDE68A",
  frameDark: "#0F172A",
  frameCyan: "#22D3EE",
  postitGreen: "#86EFAC",
  postitPink: "#F9A8D4",
  postitBlue: "#93C5FD",

  // Mobilier & objets (genG.py, genF.py)
  shelfLight: "#8B5E3C",
  shelfDark: "#5C3D27",
  bookRed: "#EF4444",
  bookAmber: "#F59E0B",
  bookGreen: "#10B981",
  bookIndigo: "#6366F1",
  bookLime: "#84CC16",
  bookRose: "#E11D48",
  bookSky: "#0EA5E9",
  bookTeal: "#14B8A6",
  lampPole: "#374151",
  sofaSeat: "#EC4899",
  coffeeTableDark: "#92400E",
  tableGreen: "#22C55E",
  beanbagLime: "#A3E635",
  aquariumStand: "#4B5563",
  aquariumTop: "#BAE6FD",
  aquariumLeft: "#38BDF8",
  fishYellow: "#FACC15",
  arcadeRose: "#F43F5E",
} as const

export const CREATURE_PART = {
  eyeDark: "#141414",
  blush: "#FF6B8A",
  sweat: "#7DD3FC",
  dogBelly: "#FFF7ED",
  mushroomStem: "#FFF1DC",
  mushroomDot: "#FEFCE8",
  penguinWhite: "#F8FAFC",
  robotScreen: "#0B1020",
  robotAntenna: "#FF4D6D",
  catEarInner: "#FFB4C6",
  catWhisker: "#0F5F57",
  beeWingFill: "#E0F2FE",
  beeStripe: "#1F1300",
} as const

/** Code mort, non porté (branches inutilisées de creature.py, iso.py et genF.py). */
export const UNUSED_PY = {
  // iso.py : anciens humains (CREATURES = False)
  humanLeg: "#2B3445",
  humanClaude: "#E0773F",
  humanCodex: "#3E4C6E",
  humanAntigravity: "#8B5CF6",
  humanKimi: "#0F9F9F",
  humanGlm: "#7C9A2E",
  humanMiniMax: "#D4A017",
  humanDeepSeek: "#4F5BD5",
  humanOllama: "#9CA3AF",
  skin1: "#F1C7A1",
  skin2: "#E2A982",
  skin3: "#C68B5E",
  skin4: "#8D5A3B",
  hair1: "#3B2A20",
  hair4: "#D6B370",

  // creature.py : branches mortes (renard, méduse, grenouille, pieuvre)
  foxEarInner: "#3B1E0E",
  jellySpark: "#F0ABFC",
  frogBelly: "#E9FCC8",
  frogMouth: "#1B3A06",
  octopusSmile: "#E0E7FF",

  // genF.py : sceneF uniquement
  sceneFCorrLight: "#F3EBDD",
  sceneFCurbLight: "#BDB3A3",
  sceneFTableDark: "#78350F",
  sceneFFrameBlue: "#BFDBFE",
} as const
