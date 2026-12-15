import { isWindow } from "@novadeck/core/roster"
import { terminalNote } from "@novadeck/core/terminals/ending"
import { isAgentProgram } from "@novadeck/core/terminals/process"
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
  if (tile.profile === "deepseek") return "deepseek"
  const process = tile.process.trim().toLowerCase()
  if (process === "agy") return "gemini"
  if (knownAgents.has(process)) return process as AgentKind
  const restored = tile.restoredProcess?.trim().toLowerCase()
  if (restored === "agy") return "gemini"
  if (restored && knownAgents.has(restored)) return restored as AgentKind
  return undefined
}

const agentLabels: Record<AgentKind, string> = {
  claude: "Claude",
  deepseek: "DeepSeek",
  codex: "Codex",
  gemini: "Antigravity",
}

/** Whether an agent runs there to take a prompt: not a shell, nor one asleep or ended. */
export const takesPrompt = (tile: Tile): boolean =>
  !isWindow(tile) &&
  tile.state === "running" &&
  (tile.agent !== undefined || isAgentProgram(tile.process))

/** Returns the display agent name for a Focus vignette, falling back to the tile name. */
export const vignetteAgentLabel = (
  tile: Tile,
  agent: AgentKind | undefined,
  profileName?: (id: string) => string | undefined,
): string => {
  if (!isWindow(tile) && tile.profile) {
    const configured = profileName?.(tile.profile)
    if (configured) return configured
  }
  return agent ? agentLabels[agent] : tile.name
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
