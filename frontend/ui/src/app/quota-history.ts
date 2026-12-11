import type { AgentAccount, UsageWindow } from "@novadeck/core/agents/account-usage"
import { minute } from "@novadeck/core/units"

export type QuotaPoint = { at: number; used: number }
export type QuotaHistory = ReadonlyMap<string, readonly QuotaPoint[]>

export const historyKey = (program: string, window: UsageWindow): string =>
  JSON.stringify([program, window.key, window.resetsAt])

export const recordQuotaUsage = (
  history: QuotaHistory,
  accounts: readonly AgentAccount[],
  at: number,
): QuotaHistory => {
  const next = new Map<string, readonly QuotaPoint[]>()
  for (const { program, windows } of accounts) {
    for (const window of windows) {
      const key = historyKey(program, window)
      const points = (history.get(key) ?? []).filter(
        (point) => point.at >= at - 30 * minute && point.at < at,
      )
      next.set(key, [...points.slice(-59), { at, used: window.used }])
    }
  }
  return next
}

export const quotaProjection = (points: readonly QuotaPoint[]): number | undefined => {
  if (points.length < 3) return undefined
  const first = points[0]!
  const last = points[points.length - 1]!
  if (last.used <= first.used || last.at <= first.at) return undefined
  const duration = (Math.max(0, 1 - last.used) * (last.at - first.at)) / (last.used - first.used)
  return Number.isFinite(duration) ? duration : undefined
}

export type QuotaPace =
  | { kind: "unknown" | "margin" | "lasting" | "full" }
  | { kind: "filling"; remaining: number }

export const quotaPace = (window: UsageWindow, points: readonly QuotaPoint[]): QuotaPace => {
  if (window.used >= 1) return { kind: "full" }
  const last = points.at(-1)
  if (!last || points.length < 3) return { kind: "unknown" }
  const remaining = quotaProjection(points)
  if (remaining === undefined) return { kind: "margin" }
  if (window.resetsAt !== null && last.at + remaining >= window.resetsAt)
    return { kind: "lasting" }
  return { kind: "filling", remaining }
}
