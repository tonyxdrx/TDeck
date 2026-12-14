import type { AgentAccount, UsageWindow } from "@novadeck/core/agents/account-usage"
import type { AgentName } from "@novadeck/core/harnesses"

import { historyKey, quotaPace, type QuotaHistory } from "./quota-history"

// Counts are open terminals supplied by the caller, not an estimate of tasks completed.
export type ChargeTerminal = { readonly agent: AgentName }
export type ChargeCandidate = {
  readonly agent: AgentName
  readonly capable: boolean
  readonly available: boolean
}
export type ChargeRow = {
  readonly agent: AgentName
  readonly terminals: number | null
  readonly capable: boolean
  readonly available: boolean
  readonly quota: number | null
  readonly inactive: boolean
}
export type ChargeResult = {
  readonly proposed: AgentName | null
  readonly rows: readonly ChargeRow[]
}

const windowOf = (account: AgentAccount | undefined, minutes: number): UsageWindow | undefined =>
  account?.windows.find((window) => window.minutes === minutes && window.scope === undefined)

/** Proposes only from known capacity and quota, never inventing a missing reading. */
export const distributeCharge = (
  candidates: readonly ChargeCandidate[],
  accounts: readonly AgentAccount[],
  history: QuotaHistory,
  terminals: readonly ChargeTerminal[] | undefined,
  now: number,
  duration: number | undefined,
): ChargeResult => {
  const rows = candidates.map(({ agent, capable, available }): ChargeRow => {
    const account = accounts.find(({ program }) => program === agent)
    const fiveHours = windowOf(account, 300)
    const count = terminals?.filter((terminal) => terminal.agent === agent).length ?? null
    return {
      agent,
      terminals: count,
      capable,
      available,
      quota: fiveHours?.used ?? null,
      inactive: capable && available && count === 0,
    }
  })
  const ranked = rows.flatMap((row) => {
    if (!row.capable || !row.available || row.quota === null || row.quota >= 0.8) return []
    const account = accounts.find(({ program }) => program === row.agent)!
    const fiveHours = windowOf(account, 300)!
    if (fiveHours.resetsAt !== null && fiveHours.resetsAt <= now) return []
    if (
      account.windows.some((window) => {
        const pace = quotaPace(window, history.get(historyKey(row.agent, window)) ?? [])
        return (
          pace.kind === "full" ||
          (duration !== undefined && pace.kind === "filling" && pace.remaining < duration)
        )
      })
    )
      return []
    const week = windowOf(account, 7 * 24 * 60)
    return [{ row, reset: fiveHours.resetsAt ?? Infinity, week: week?.used ?? Infinity }]
  })
  ranked.sort(
    (a, b) =>
      a.reset - b.reset ||
      a.row.quota! - b.row.quota! ||
      a.week - b.week ||
      (a.row.terminals ?? Infinity) - (b.row.terminals ?? Infinity),
  )
  return { proposed: ranked[0]?.row.agent ?? null, rows }
}
