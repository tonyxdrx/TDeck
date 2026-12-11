import { addTokenUsage, tokenUsageFields, type TokenUsage } from "../tokens"
import { day, hour } from "../units"
import type { PriceChannel } from "./token-prices"

export const tokenFields = ["input", "output", "cacheRead", "cacheWrite"] as const
export const historyDays = 30
export const tokenHour = (at: number): number => Math.floor(at / hour) * hour

export type TokenBucket = {
  readonly at: number
  readonly source: string
  readonly usage: TokenUsage
  readonly billing?: TokenBilling
  readonly firstSample?: number
  readonly lastSample?: number
}

export type TokenBilling = {
  readonly terminal: string
  readonly model?: string
  readonly channel?: PriceChannel
  readonly subscription: boolean
}
export type TokenReading = TokenBucket & { readonly id: string; readonly run?: number }
export type TokenHistory = {
  readonly buckets: readonly TokenBucket[]
  readonly readings: readonly TokenReading[]
}

export const emptyTokenHistory: TokenHistory = { buckets: [], readings: [] }

const firstHour = (now: number, days: number): number => tokenHour(now) - days * day + hour
const bucketKey = (bucket: TokenBucket): string => {
  const { at, source, billing } = bucket
  return billing
    ? JSON.stringify([
        at,
        source,
        billing.terminal,
        billing.model,
        billing.channel,
        billing.subscription,
      ])
    : `${at}/${source}`
}

export const recordTokens = (
  history: TokenHistory,
  readings: readonly TokenReading[],
  now: number,
  baseline = false,
): TokenHistory => {
  const first = firstHour(now, historyDays)
  const buckets = new Map(
    history.buckets.filter(({ at }) => at >= first).map((bucket) => [bucketKey(bucket), bucket]),
  )
  const active = new Set(readings.map(({ id }) => id))
  const checkpoints = new Map(
    history.readings.filter(({ at, id }) => at >= first || active.has(id)).map((r) => [r.id, r]),
  )
  let changed =
    buckets.size !== history.buckets.length || checkpoints.size !== history.readings.length
  for (const reading of readings) {
    const { id, source, at, usage, run } = reading
    if (at < first || at > now) continue
    const held = checkpoints.get(id)
    if (held && at < held.at) continue
    const previous = held?.source === source && held.run === run ? held.usage : undefined
    const reset = tokenFields.some(
      (field) => usage[field] !== undefined && usage[field] < (previous?.[field] ?? 0),
    )
    const counts = reset ? { ...usage } : { ...previous, ...usage }
    const delta: TokenUsage = {}
    for (const field of tokenUsageFields) {
      const count = usage[field]
      if (count === undefined || (!reset && count === previous?.[field])) continue
      delta[field] = count - (reset ? 0 : (previous?.[field] ?? 0))
    }
    if (Object.keys(delta).length === 0) continue
    checkpoints.set(id, { ...reading, usage: counts })
    changed = true
    if (baseline && !previous) continue
    const start = tokenHour(at)
    const bucket = {
      at: start,
      source,
      usage: delta,
      ...(reading.billing && { billing: reading.billing }),
    }
    const key = bucketKey(bucket)
    const previousBucket = buckets.get(key)
    buckets.set(key, {
      ...bucket,
      usage: addTokenUsage(previousBucket?.usage, delta),
      ...(reading.billing && {
        firstSample: Math.min(previousBucket?.firstSample ?? at, at),
        lastSample: Math.max(previousBucket?.lastSample ?? at, at),
      }),
    })
  }
  return changed ? { buckets: [...buckets.values()], readings: [...checkpoints.values()] } : history
}

export const tokenPeriods = [1, 7, 30] as const
export type TokenPeriod = (typeof tokenPeriods)[number]

export const tokensInPeriod = (buckets: readonly TokenBucket[], now: number, days: TokenPeriod) => {
  const start = firstHour(now, days)
  const end = tokenHour(now)
  const columns = Array.from({ length: days === 1 ? 24 : days }, (_, index) => ({
    at: start + index * (days === 1 ? hour : day),
    sources: new Map<string, TokenUsage>(),
  }))
  const totals = new Map<string, TokenUsage>()
  for (const { at, source, usage } of buckets) {
    if (at < start || at > end) continue
    const column = columns[Math.floor((at - start) / (days === 1 ? hour : day))]!
    column.sources.set(source, addTokenUsage(column.sources.get(source), usage))
    totals.set(source, addTokenUsage(totals.get(source), usage))
  }
  return { columns, totals }
}
