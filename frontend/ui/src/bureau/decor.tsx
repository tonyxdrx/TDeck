export type CommonRoomKind = "salon" | "cafe" | "reunion"

/* Palette commune limitée pour tout le décor du Bureau.
 * Règles pixel art : hard edges, pas d'anti-aliasing, positions entières,
 * hue shifting subtil sur les rampes (ombre plus froide, lumière plus chaude). */
const PALETTE = {
  wood: "#b45309",
  woodDark: "#78350f",
  woodLight: "#f59e0b",
  metal: "#475569",
  metalDark: "#334155",
  paper: "#f8fafc",
  ink: "#0f172a",
  screen: "#38bdf8",
  screenAlt: "#34d399",
  plant: "#16a34a",
  plantLight: "#22c55e",
  pot: "#92400e",
  lamp: "#fde047",
  lampBlue: "#38bdf8",
  lampPurple: "#a78bfa",
  lampGreen: "#34d399",
  lampPink: "#f472b6",
  lampRed: "#fb7185",
  coffee: "#78350f",
  coffeeLight: "#a16207",
  water: "#38bdf8",
  postit: "#fde047",
  postitPink: "#f472b6",
  postitBlue: "#38bdf8",
} as const

type Rect = readonly [x: number, y: number, w: number, h: number, fill: string]

const rects = (list: readonly Rect[]): React.JSX.Element[] =>
  list.map(([x, y, w, h, fill]) => (
    <rect key={`${x},${y},${w},${h},${fill}`} x={x} y={y} width={w} height={h} fill={fill} />
  ))

const lampColorOf = (index: number): string => {
  switch (index % 6) {
    case 0:
      return PALETTE.lamp
    case 1:
      return PALETTE.lampBlue
    case 2:
      return PALETTE.lampPurple
    case 3:
      return PALETTE.lampGreen
    case 4:
      return PALETTE.lampPink
    default:
      return PALETTE.lampRed
  }
}

const svgRoot = (children: React.ReactNode): React.JSX.Element => (
  <svg
    className="bureau-decor-svg"
    viewBox="0 0 64 44"
    shapeRendering="crispEdges"
    aria-hidden="true"
  >
    {children}
  </svg>
)

/** Meubles d'un poste de travail. 6 variantes par `tint` (lampe + disposition). */
export const DeskFurniture = ({ tint }: { readonly tint: number }): React.JSX.Element => {
  const lampIndex = Math.abs(tint) % 6
  const lampColor = lampColorOf(lampIndex)
  const variant = lampIndex % 3

  const rug: readonly Rect[] =
    variant === 0
      ? [
          [10, 30, 44, 12, PALETTE.metal],
          [12, 32, 40, 8, PALETTE.metalDark],
        ]
      : variant === 1
        ? [
            [8, 28, 48, 14, PALETTE.metal],
            [10, 30, 44, 10, PALETTE.metalDark],
          ]
        : [
            [12, 32, 40, 10, PALETTE.metal],
            [14, 34, 36, 6, PALETTE.metalDark],
          ]

  const shelf: readonly Rect[] =
    variant === 0
      ? [
          [4, 4, 14, 10, PALETTE.woodDark],
          [4, 10, 14, 2, PALETTE.wood],
          [5, 5, 4, 4, PALETTE.screen],
          [10, 6, 4, 3, PALETTE.lamp],
        ]
      : variant === 1
        ? [
            [46, 4, 14, 10, PALETTE.woodDark],
            [46, 10, 14, 2, PALETTE.wood],
            [47, 5, 4, 4, PALETTE.screenAlt],
            [54, 6, 4, 3, PALETTE.lampBlue],
          ]
        : [
            [4, 4, 14, 10, PALETTE.woodDark],
            [4, 10, 14, 2, PALETTE.wood],
            [5, 5, 4, 4, PALETTE.screen],
            [10, 6, 4, 3, PALETTE.lampPurple],
          ]

  const poster: readonly Rect[] =
    variant === 0
      ? [
          [24, 3, 10, 8, PALETTE.ink],
          [25, 4, 8, 6, PALETTE.lampPurple],
          [27, 5, 4, 3, PALETTE.lamp],
        ]
      : variant === 1
        ? [
            [22, 2, 12, 10, PALETTE.ink],
            [23, 3, 10, 8, PALETTE.screen],
            [26, 5, 4, 3, PALETTE.lamp],
          ]
        : [
            [26, 3, 10, 8, PALETTE.ink],
            [27, 4, 8, 6, PALETTE.lampPink],
            [29, 5, 4, 3, PALETTE.lamp],
          ]

  const seat: readonly Rect[] =
    variant === 0
      ? [
          [2, 22, 12, 8, PALETTE.wood],
          [3, 24, 10, 4, PALETTE.woodLight],
        ]
      : variant === 1
        ? [
            [2, 24, 10, 6, PALETTE.wood],
            [3, 25, 8, 4, PALETTE.woodLight],
            [4, 21, 6, 3, PALETTE.woodDark],
          ]
        : [
            [2, 25, 10, 6, PALETTE.wood],
            [3, 26, 8, 4, PALETTE.woodLight],
            [13, 26, 5, 5, PALETTE.metal],
            [14, 27, 3, 3, PALETTE.woodLight],
          ]

  const plant: readonly Rect[] = [
    [52, 26, 6, 5, PALETTE.pot],
    [53, 21, 4, 5, PALETTE.plant],
    [51, 23, 3, 2, PALETTE.plantLight],
    [56, 22, 3, 2, PALETTE.plantLight],
  ]

  const desk: readonly Rect[] = [
    [36, 18, 18, 10, PALETTE.woodDark],
    [40, 11, 12, 8, PALETTE.ink],
    [41, 12, 10, 6, PALETTE.metalDark],
  ]

  const keyboard: readonly Rect[] = [
    [42, 29, 10, 3, PALETTE.metal],
    [43, 30, 8, 1, PALETTE.ink],
  ]

  const extras: readonly Rect[] =
    variant === 2
      ? [
          [16, 2, 8, 10, PALETTE.paper],
          [17, 3, 6, 8, PALETTE.wood],
          [18, 4, 1, 4, PALETTE.ink],
          [21, 4, 1, 4, PALETTE.ink],
        ]
      : [
          [18, 3, 4, 4, PALETTE.woodDark],
          [18, 2, 4, 1, PALETTE.ink],
        ]

  return svgRoot(
    <g>
      <g>{rects(rug)}</g>
      <g>{rects(shelf)}</g>
      <g>{rects(poster)}</g>
      <g>{rects(seat)}</g>
      <g className="bureau-plant">{rects(plant)}</g>
      <g className="bureau-lamp-glow">
        <rect
          x={48}
          y={8}
          width={6}
          height={5}
          className={`bureau-lamp-${lampIndex}`}
          fill={lampColor}
        />
        <rect x={50} y={13} width={2} height={6} fill={PALETTE.metal} />
      </g>
      <g>{rects(desk)}</g>
      <g>{rects(keyboard)}</g>
      <g className="bureau-screen-lines">
        <rect x={42} y={13} width={6} height={1} fill={PALETTE.screen} />
        <rect x={42} y={15} width={8} height={1} fill={PALETTE.screenAlt} />
        <rect x={42} y={17} width={5} height={1} fill={PALETTE.screen} />
      </g>
      <g>{rects(extras)}</g>
    </g>,
  )
}

/** Décors des pièces communes, plus animés et reconnaissables. */
export const CommonRoomDecor = ({ kind }: { readonly kind: CommonRoomKind }): React.JSX.Element => {
  if (kind === "salon") {
    return svgRoot(
      <g>
        <rect x={6} y={28} width={52} height={12} fill={PALETTE.metal} opacity="0.6" />
        <rect x={8} y={30} width={48} height={8} fill={PALETTE.metalDark} opacity="0.6" />
        {/* Canapé */}
        <rect x={12} y={14} width={28} height={10} fill={PALETTE.wood} />
        <rect x={14} y={16} width={24} height={6} fill={PALETTE.woodLight} />
        <rect x={10} y={20} width={4} height={6} fill={PALETTE.woodDark} />
        <rect x={38} y={20} width={4} height={6} fill={PALETTE.woodDark} />
        {/* Table basse */}
        <rect x={22} y={28} width={16} height={4} fill={PALETTE.woodDark} />
        <rect x={24} y={26} width={12} height={2} fill={PALETTE.wood} />
        {/* Lampadaire */}
        <g className="bureau-lamp-glow">
          <rect x={48} y={4} width={6} height={8} fill={PALETTE.lamp} />
          <rect x={50} y={12} width={2} height={10} fill={PALETTE.metal} />
          <rect x={48} y={22} width={6} height={2} fill={PALETTE.metalDark} />
        </g>
        {/* Plante */}
        <g className="bureau-plant">
          <rect x={4} y={26} width={6} height={5} fill={PALETTE.pot} />
          <rect x={5} y={20} width={4} height={6} fill={PALETTE.plant} />
          <rect x={3} y={22} width={3} height={2} fill={PALETTE.plantLight} />
        </g>
      </g>,
    )
  }

  if (kind === "cafe") {
    return svgRoot(
      <g>
        {/* Comptoir */}
        <rect x={8} y={18} width={36} height={10} fill={PALETTE.woodDark} />
        <rect x={10} y={20} width={32} height={6} fill={PALETTE.wood} />
        {/* Petite lumière au-dessus de la machine */}
        <g className="bureau-lamp-glow">
          <rect x={14} y={3} width={8} height={2} fill={PALETTE.lamp} />
          <rect x={16} y={5} width={4} height={2} fill={PALETTE.lampPurple} />
        </g>
        {/* Machine à café + vapeur */}
        <rect x={12} y={8} width={12} height={10} fill={PALETTE.metalDark} />
        <rect x={14} y={10} width={8} height={6} fill={PALETTE.metal} />
        <rect x={16} y={6} width={4} height={2} fill={PALETTE.coffeeLight} />
        <g className="bureau-steam">
          <rect x={17} y={2} width={2} height={4} fill={PALETTE.paper} opacity="0.7" />
          <rect x={21} y={1} width={2} height={4} fill={PALETTE.paper} opacity="0.6" />
        </g>
        {/* Tasses */}
        <rect x={26} y={16} width={4} height={4} fill={PALETTE.paper} />
        <rect x={32} y={16} width={4} height={4} fill={PALETTE.paper} />
        <rect x={27} y={17} width={2} height={2} fill={PALETTE.coffee} />
        <rect x={33} y={17} width={2} height={2} fill={PALETTE.coffee} />
        {/* Distributeur d'eau */}
        <rect x={46} y={14} width={10} height={14} fill={PALETTE.metal} />
        <rect x={48} y={16} width={6} height={10} fill={PALETTE.water} opacity="0.5" />
        <rect x={50} y={26} width={2} height={2} fill={PALETTE.metalDark} />
        {/* Plante */}
        <g className="bureau-plant">
          <rect x={4} y={30} width={5} height={5} fill={PALETTE.pot} />
          <rect x={5} y={25} width={3} height={5} fill={PALETTE.plant} />
          <rect x={3} y={27} width={3} height={2} fill={PALETTE.plantLight} />
        </g>
      </g>,
    )
  }

  return svgRoot(
    <g>
      {/* Grande table */}
      <rect x={14} y={20} width={36} height={12} fill={PALETTE.woodDark} />
      <rect x={16} y={22} width={32} height={8} fill={PALETTE.wood} />
      {/* Chaises */}
      <rect x={18} y={14} width={6} height={6} fill={PALETTE.metal} />
      <rect x={40} y={14} width={6} height={6} fill={PALETTE.metal} />
      <rect x={18} y={34} width={6} height={6} fill={PALETTE.metal} />
      <rect x={40} y={34} width={6} height={6} fill={PALETTE.metal} />
      {/* Projecteur / lumière de réunion */}
      <g className="bureau-lamp-glow">
        <rect x={28} y={2} width={8} height={2} fill={PALETTE.lamp} />
        <rect x={30} y={4} width={4} height={4} fill={PALETTE.lampBlue} opacity="0.5" />
      </g>
      {/* Tableau blanc + post-its */}
      <rect x={16} y={4} width={32} height={10} fill={PALETTE.paper} />
      <rect x={18} y={6} width={14} height={2} fill={PALETTE.ink} />
      <rect x={18} y={10} width={22} height={2} fill={PALETTE.ink} />
      <rect x={34} y={5} width={3} height={3} fill={PALETTE.postit} />
      <rect x={38} y={6} width={3} height={3} fill={PALETTE.postitPink} />
      <rect x={42} y={5} width={3} height={3} fill={PALETTE.postitBlue} />
      {/* Horloge */}
      <rect x={54} y={28} width={8} height={8} fill={PALETTE.paper} />
      <rect x={56} y={30} width={2} height={4} fill={PALETTE.ink} />
      <rect x={57} y={32} width={3} height={1} fill={PALETTE.ink} />
    </g>,
  )
}

export const CorridorBench = (): React.JSX.Element => (
  <svg viewBox="0 0 24 18" shapeRendering="crispEdges" aria-hidden="true">
    <rect x={2} y={8} width={14} height={4} fill={PALETTE.wood} />
    <rect x={3} y={12} width={2} height={4} fill={PALETTE.woodDark} />
    <rect x={13} y={12} width={2} height={4} fill={PALETTE.woodDark} />
    <rect x={18} y={10} width={4} height={4} fill={PALETTE.woodLight} />
    <rect x={19} y={6} width={2} height={4} fill={PALETTE.plant} />
  </svg>
)

export const PerimeterTree = (): React.JSX.Element => (
  <svg viewBox="0 0 16 20" shapeRendering="crispEdges" aria-hidden="true">
    <rect x={6} y={14} width={4} height={5} fill={PALETTE.woodDark} />
    <rect x={3} y={8} width={10} height={6} fill={PALETTE.plant} />
    <rect x={4} y={4} width={8} height={5} fill={PALETTE.plantLight} />
    <rect x={6} y={1} width={4} height={3} fill={PALETTE.plantLight} />
  </svg>
)
