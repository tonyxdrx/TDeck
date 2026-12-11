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
  const name = profile?.name ?? agent?.shortName ?? profileId ?? source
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

// A prepaid bucket has no time window and never resets. Only a credit reading can fill
// the meter: token totals and ordinary profile limits say nothing about the balance.
export const profileCredits = (rows: readonly TokenRow[]): ReadonlyMap<string, number> => {
  const credits = new Map<string, number>()
  for (const { source, usage } of rows) {
    if (!source.startsWith("profile/")) continue
    for (const { scope, minutes, resetsAt, used } of usage?.limits ?? []) {
      if (scope === "credit" && minutes === null && resetsAt === null && used >= 0 && used <= 1)
        credits.set(source, Math.max(used, credits.get(source) ?? 0))
    }
  }
  return credits
}

export const cacheTokens = (usage: TokenUsage | undefined): number | undefined =>
  tokenTotal({ cacheRead: usage?.cacheRead, cacheWrite: usage?.cacheWrite })
