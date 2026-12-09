import { isWindow } from "@novadeck/core/roster"
import { terminalNote } from "@novadeck/core/terminals/ending"
import type { Tile } from "@novadeck/core/types"

export type AgentKind = "claude" | "deepseek" | "codex" | "gemini"

const knownAgents: ReadonlySet<string> = new Set<AgentKind>([
  "claude",
  "deepseek",
  "codex",
  "gemini",
])

/** Maps a terminal tile to its known agent kind for Neon styling, if any. */
export const agentKindOf = (tile: Tile): AgentKind | undefined => {
  if (isWindow(tile)) return undefined
  const process = tile.process.trim().toLowerCase()
  if (knownAgents.has(process)) return process as AgentKind
  const restored = tile.restoredProcess?.trim().toLowerCase()
  if (restored && knownAgents.has(restored)) return restored as AgentKind
  return undefined
}

/** Returns the agent kind when the terminal title does not already start with it. */
export const agentTitlePrefix = (
  tile: Tile,
  agent: AgentKind | undefined,
): AgentKind | undefined => {
  if (!agent) return undefined
  return tile.name.trim().toLowerCase().startsWith(agent) ? undefined : agent
}

/** Derives a short French status label for a Focus agent vignette from real terminal state. */
export const vignetteStatusOf = (tile: Tile): string => {
  if (isWindow(tile)) return "fenêtre"
  const { phase, need, failed } = terminalNote(tile, { need: undefined }, undefined)
  if (need !== undefined) return "attend ta réponse"
  if (phase === "running" || phase === "starting" || phase === "waking") return "écrit"
  const outcome = tile.state === "running" ? tile.agent?.lastTurn?.outcome : undefined
  if (phase === "done" || outcome === "completed" || outcome === "failed") {
    return failed || outcome === "failed" ? "erreur" : "terminé"
  }
  if (phase === "waiting") return "en attente"
  if (phase === "paused") return "en pause"
  if (phase === "sleeping") return "en veille"
  if (phase === "ended") return "terminé"
  return "prêt"
}
