import { tokenTotal, type Telemetry } from "@novadeck/core/agents/telemetry"
import type { AiProfileView } from "@novadeck/core/desktop/ai-profiles"
import { harnesses } from "@novadeck/core/harnesses"
import { isAgentProgram } from "@novadeck/core/terminals/process"
import { addTokenUsage, type TokenUsage } from "@novadeck/core/tokens"
import type { AgentUsage, TerminalMetadata } from "@novadeck/core/types"
import type { CSSProperties } from "react"

export type TokenSeat = { readonly context: string; readonly terminal: TerminalMetadata }
export type TokenRow = {
  readonly id: string
  readonly source: string
  readonly task: string
  readonly usage?: AgentUsage
}

export const isDeepSeek = (profile: AiProfileView | undefined, id: string): boolean =>
  profile?.provider === "deepseek" ||
  (profile?.model.toLowerCase().includes("deepseek") ?? id === "deepseek")

export const tokenSource = (
  source: string,
  profiles: readonly AiProfileView[],
): { name: string; style: CSSProperties } => {
  const profileId = source.startsWith("profile/") ? source.slice("profile/".length) : undefined
  const profile = profiles.find(({ id }) => id === profileId)
  const agent = harnesses.find(({ id }) => id === source)
  const color =
    profileId !== undefined
      ? isDeepSeek(profile, profileId)
        ? "deepseek"
        : (profile?.provider ?? "profile")
      : source === "agy"
        ? "gemini"
        : source
  const name = profile?.name ?? agent?.name ?? profileId ?? source
  const colorToken = /^[a-z-]+$/.test(color) ? `--agent-${color}` : "--agent-profile"
  return {
    name,
    style: { "--token-agent": `var(${colorToken}, var(--color-ink))` } as CSSProperties,
  }
}

export const tokenRows = (seats: readonly TokenSeat[], telemetry: Telemetry): TokenRow[] =>
  seats.flatMap(({ terminal, context }) => {
    const usage = telemetry[context]?.[terminal.id]
    const profile = terminal.profile ?? usage?.profile
    const program = usage?.program ?? terminal.restoredProcess ?? terminal.process
    if (!profile && !usage && !isAgentProgram(program)) return []
    return [
      {
        id: terminal.id,
        source: profile === undefined ? program : `profile/${profile}`,
        task: terminal.name,
        ...(usage && { usage }),
      },
    ]
  })

export const profileTotals = (
  rows: readonly TokenRow[],
): ReadonlyMap<string, TokenUsage | undefined> => {
  const totals = new Map<string, TokenUsage | undefined>()
  for (const { source, usage } of rows) {
    if (!source.startsWith("profile/")) continue
    const held = totals.get(source)
    totals.set(source, usage?.usage ? addTokenUsage(held, usage.usage) : held)
  }
  return totals
}

export const cacheTokens = (usage: TokenUsage | undefined): number | undefined =>
  tokenTotal({ cacheRead: usage?.cacheRead, cacheWrite: usage?.cacheWrite })
