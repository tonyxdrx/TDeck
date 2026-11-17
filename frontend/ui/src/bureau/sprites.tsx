import type { BureauState } from "@novadeck/core/bureau"
import type * as React from "react"

export type SpriteAiKind =
  | "claude"
  | "codex"
  | "agy"
  | "deepseek"
  | "ollama-kimi"
  | "ollama-glm"
  | "default"

// Contour sélectif sombre, commun à tous les personnages.
const OUTLINE = "#161224"

// Couleurs des effets d'état (indépendantes du personnage).
const WAIT = "#f59e0b"
const IDLE = "#94a3b8"
const STEAM = "#e2e8f0"
const DONE = "#22c55e"
const ERROR = "#ef4444"

type Palette = {
  readonly body: string
  readonly light: string
  readonly shadow: string
  readonly accent: string
}

export const spriteAiOf = (ai: string): SpriteAiKind => {
  switch (ai.trim().toLowerCase()) {
    case "claude":
      return "claude"
    case "codex":
      return "codex"
    case "agy":
    case "antigravity":
      return "agy"
    case "deepseek":
      return "deepseek"
    case "ollama-kimi":
    case "kimi":
      return "ollama-kimi"
    case "ollama-glm":
    case "glm":
      return "ollama-glm"
    default:
      return "default"
  }
}

// Palette limitée avec hue shifting : l'ombre décale vers le froid/violet,
// la lumière vers le chaud/jaune. Jamais de pillow shading.
const palettes: Record<SpriteAiKind, Palette> = {
  claude: { body: "#e8963e", light: "#f7c65c", shadow: "#7c4a6b", accent: "#f4c95d" },
  codex: { body: "#2fa8c4", light: "#7fd6e8", shadow: "#2d4a7a", accent: "#b8f2ff" },
  agy: { body: "#8a6bd6", light: "#c99adf", shadow: "#4a3a8a", accent: "#e06b6b" },
  deepseek: { body: "#3fae8a", light: "#8fd9a8", shadow: "#2a5a6e", accent: "#eaffd0" },
  "ollama-kimi": { body: "#e06b9a", light: "#ffb3c8", shadow: "#7a3a6e", accent: "#f4e3a8" },
  "ollama-glm": { body: "#38b2a0", light: "#8adfd0", shadow: "#2a5a6e", accent: "#d97757" },
  default: { body: "#6b7a90", light: "#a8b4c4", shadow: "#3d4a5c", accent: "#9a6b4a" },
}

const paletteOf = (kind: SpriteAiKind): Palette => palettes[kind]

type Rect = readonly [x: number, y: number, w: number, h: number, fill: string]

const rects = (list: readonly Rect[]): React.JSX.Element[] =>
  list.map(([x, y, w, h, fill]) => (
    <rect key={`${x},${y},${w},${h},${fill}`} x={x} y={y} width={w} height={h} fill={fill} />
  ))

const shift = (list: readonly Rect[], dy: number): readonly Rect[] =>
  list.map(([x, y, w, h, fill]) => [x, y + dy, w, h, fill] as const)

// ——— Partie basse du corps (statique) : silhouette propre à chaque agent ———

const torsoOf = (kind: SpriteAiKind, p: Palette): readonly Rect[] => {
  switch (kind) {
    case "claude":
      // Chef : large cape triangulaire + couronne.
      return [
        [9, 11, 14, 4, p.shadow],
        [7, 15, 18, 7, p.shadow],
        [5, 22, 22, 7, p.shadow],
        [7, 15, 1, 7, p.accent],
        [24, 15, 1, 7, p.accent],
        [5, 28, 22, 1, p.accent],
        [12, 11, 8, 10, p.body],
        [12, 21, 8, 2, p.body],
        [14, 9, 4, 2, p.shadow],
        [9, 29, 4, 2, p.shadow],
        [19, 29, 4, 2, p.shadow],
      ]
    case "codex":
      // Technicien : épaules carrées + antenne dorsale.
      return [
        [22, 2, 1, 6, OUTLINE],
        [21, 2, 3, 1, p.accent],
        [7, 11, 18, 4, p.body],
        [7, 11, 18, 1, p.light],
        [11, 15, 10, 9, p.body],
        [14, 17, 4, 4, p.accent],
        [15, 18, 2, 2, p.shadow],
        [11, 24, 4, 6, p.shadow],
        [17, 24, 4, 6, p.shadow],
        [10, 30, 5, 1, p.body],
        [17, 30, 5, 1, p.body],
      ]
    case "agy":
      // Aviateur : silhouette mince + écharpe flottante.
      return [
        [7, 12, 6, 2, p.accent],
        [5, 14, 3, 2, p.accent],
        [4, 16, 2, 4, p.accent],
        [13, 14, 6, 8, p.body],
        [13, 14, 6, 3, p.shadow],
        [12, 14, 2, 5, p.body],
        [18, 14, 2, 5, p.body],
        [13, 22, 3, 8, p.shadow],
        [16, 22, 3, 8, p.shadow],
        [13, 30, 3, 1, p.body],
        [16, 30, 3, 1, p.body],
      ]
    case "deepseek":
      // Scaphandrier/sonde : corps trapu + phare frontal.
      return [
        [9, 16, 14, 9, p.body],
        [9, 16, 14, 1, p.light],
        [9, 20, 14, 1, p.shadow],
        [7, 17, 3, 6, p.body],
        [22, 17, 3, 6, p.body],
        [13, 18, 2, 2, p.accent],
        [17, 18, 2, 2, p.accent],
        [10, 25, 5, 5, p.shadow],
        [17, 25, 5, 5, p.shadow],
        [9, 30, 6, 1, p.body],
        [17, 30, 6, 1, p.body],
      ]
    case "ollama-kimi":
      // Silhouette élancée + grandes manches.
      return [
        [9, 17, 5, 5, p.body],
        [18, 17, 5, 5, p.body],
        [8, 16, 2, 4, p.shadow],
        [22, 16, 2, 4, p.shadow],
        [13, 16, 6, 9, p.body],
        [13, 22, 6, 2, p.light],
        [14, 25, 2, 6, p.shadow],
        [17, 25, 2, 6, p.shadow],
        [13, 30, 3, 1, p.body],
        [16, 30, 3, 1, p.body],
      ]
    case "ollama-glm":
      // Ingénieur : béret + bretelles.
      return [
        [10, 15, 3, 6, p.body],
        [19, 15, 3, 6, p.body],
        [12, 15, 8, 10, p.body],
        [13, 15, 2, 7, p.shadow],
        [17, 15, 2, 7, p.shadow],
        [12, 25, 4, 5, p.shadow],
        [16, 25, 4, 5, p.shadow],
        [11, 30, 5, 1, p.body],
        [16, 30, 5, 1, p.body],
      ]
    default:
      // Agent sobre : casquette + sacoche.
      return [
        [10, 15, 3, 6, p.body],
        [19, 15, 3, 6, p.body],
        [12, 15, 8, 10, p.body],
        [13, 14, 2, 11, p.shadow],
        [19, 19, 5, 5, p.accent],
        [20, 20, 3, 1, OUTLINE],
        [12, 25, 4, 5, p.shadow],
        [16, 25, 4, 5, p.shadow],
        [11, 30, 5, 1, p.body],
        [16, 30, 5, 1, p.body],
      ]
  }
}

// ——— Tête + coiffe (partie animée pendant « working ») ———

const headOf = (kind: SpriteAiKind, p: Palette): readonly Rect[] => {
  switch (kind) {
    case "claude":
      return [
        [12, 1, 8, 2, p.accent],
        [13, 0, 2, 1, p.accent],
        [16, 0, 2, 1, p.accent],
        [19, 0, 1, 1, p.accent],
        [13, 3, 6, 5, p.body],
        [14, 3, 4, 1, p.light],
        [14, 5, 2, 2, OUTLINE],
        [17, 5, 2, 2, OUTLINE],
        [18, 6, 3, 1, OUTLINE],
        [20, 6, 1, 4, OUTLINE],
        [20, 10, 2, 2, p.accent],
      ]
    case "codex":
      return [
        [12, 6, 8, 6, p.body],
        [13, 6, 6, 1, p.light],
        [11, 7, 10, 3, p.accent],
        [12, 8, 8, 1, p.shadow],
      ]
    case "agy":
      return [
        [13, 3, 6, 3, p.shadow],
        [13, 5, 6, 6, p.body],
        [14, 5, 4, 1, p.light],
        [12, 6, 4, 4, p.accent],
        [16, 6, 4, 4, p.accent],
        [13, 7, 2, 2, p.light],
        [17, 7, 2, 2, p.light],
        [15, 7, 2, 1, OUTLINE],
      ]
    case "deepseek":
      return [
        [11, 4, 10, 4, p.body],
        [9, 8, 14, 5, p.body],
        [12, 5, 6, 1, p.light],
        [12, 9, 8, 3, p.shadow],
        [14, 6, 4, 4, p.accent],
        [15, 7, 2, 2, p.light],
        [18, 8, 6, 1, p.accent],
      ]
    case "ollama-kimi":
      return [
        [5, 5, 3, 12, p.accent],
        [5, 3, 7, 2, p.accent],
        [5, 15, 7, 2, p.accent],
        [13, 8, 6, 6, p.body],
        [14, 8, 4, 1, p.light],
        [14, 10, 2, 2, OUTLINE],
        [17, 10, 2, 2, OUTLINE],
      ]
    case "ollama-glm":
      return [
        [12, 4, 8, 3, p.accent],
        [11, 6, 10, 2, p.accent],
        [15, 3, 2, 1, p.accent],
        [14, 1, 1, 3, OUTLINE],
        [18, 1, 1, 3, OUTLINE],
        [13, 0, 3, 1, p.accent],
        [18, 0, 3, 1, p.accent],
        [13, 7, 6, 6, p.body],
        [13, 8, 4, 4, p.accent],
        [17, 8, 4, 4, p.accent],
        [14, 9, 2, 2, p.light],
        [18, 9, 2, 2, p.light],
        [16, 9, 1, 1, OUTLINE],
      ]
    default:
      return [
        [12, 4, 8, 3, p.accent],
        [19, 5, 5, 1, p.accent],
        [13, 7, 6, 5, p.body],
        [14, 7, 4, 1, p.light],
        [14, 9, 2, 2, OUTLINE],
        [17, 9, 2, 2, OUTLINE],
      ]
  }
}

// ——— Effets d'état (superposés) ———

const fxOf = (state: BureauState, p: Palette): readonly Rect[] => {
  switch (state) {
    case "waiting":
      // Main levée + « ! ».
      return [
        [21, 8, 2, 6, p.body],
        [20, 3, 3, 5, p.body],
        [20, 2, 3, 2, p.light],
        [27, 3, 3, 7, WAIT],
        [27, 12, 3, 3, WAIT],
      ]
    case "idle":
      // Tasse de café + « Zzz ».
      return [
        [25, 2, 5, 1, IDLE],
        [25, 5, 5, 1, IDLE],
        [29, 2, 1, 4, IDLE],
        [28, 8, 3, 1, IDLE],
        [28, 10, 3, 1, IDLE],
        [30, 8, 1, 3, IDLE],
        [22, 18, 6, 5, IDLE],
        [27, 19, 2, 3, IDLE],
        [23, 16, 2, 2, STEAM],
        [25, 15, 1, 1, STEAM],
      ]
    case "done":
      // Coche « ✓ ».
      return [
        [23, 5, 3, 3, DONE],
        [26, 2, 3, 3, DONE],
        [20, 8, 3, 3, DONE],
        [17, 11, 3, 3, DONE],
        [14, 14, 3, 3, DONE],
      ]
    case "error":
      // Croix « × ».
      return [
        [22, 5, 3, 3, ERROR],
        [25, 8, 3, 3, ERROR],
        [28, 11, 3, 3, ERROR],
        [28, 5, 3, 3, ERROR],
        [22, 11, 3, 3, ERROR],
      ]
    default:
      return []
  }
}

const fxClassOf = (state: BureauState): string | null => {
  switch (state) {
    case "waiting":
      return "bureau-fx-waiting"
    case "idle":
      return "bureau-fx-idle"
    case "done":
      return "bureau-fx-done"
    case "error":
      return "bureau-fx-error"
    default:
      return null
  }
}

export const AgentSprite = ({
  ai,
  state,
}: {
  readonly ai: string
  readonly state: BureauState
}): React.JSX.Element => {
  const kind = spriteAiOf(ai)
  const p = paletteOf(kind)
  const head = headOf(kind, p)
  const working = state === "working"
  const fxClass = fxClassOf(state)

  return (
    <svg
      viewBox="0 0 32 32"
      shapeRendering="crispEdges"
      className="bureau-sprite"
      role="img"
      aria-label={`${ai} ${state}`}
    >
      <g className="bureau-char-core">
        {rects(torsoOf(kind, p))}
        {working ? null : rects(head)}
      </g>
      {working ? (
        <>
          <g className="bureau-frame-a">{rects(head)}</g>
          <g className="bureau-frame-b">{rects(shift(head, 1))}</g>
        </>
      ) : (
        fxClass !== null && <g className={fxClass}>{rects(fxOf(state, p))}</g>
      )}
    </svg>
  )
}
