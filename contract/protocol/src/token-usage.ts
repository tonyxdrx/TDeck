export type TokenUsage = {
  input?: number | undefined
  output?: number | undefined
  cacheRead?: number | undefined
  cacheWrite?: number | undefined
  cacheWrite5m?: number | undefined
  cacheWrite1h?: number | undefined
}

export const tokenUsageFields = [
  "input",
  "output",
  "cacheRead",
  "cacheWrite",
  "cacheWrite5m",
  "cacheWrite1h",
] as const

export type DailyTokenUsage = { readonly day: number; readonly usage: TokenUsage }

export const addTokenUsage = (held: TokenUsage | undefined, usage: TokenUsage): TokenUsage => {
  const total = { ...held }
  for (const key of tokenUsageFields) {
    const count = usage[key]
    if (count !== undefined) total[key] = (total[key] ?? 0) + count
  }
  return total
}

/** The start of a calendar day in the local time zone, in epoch milliseconds. */
export const tokenDay = (at: number): number => {
  const date = new Date(at)
  return date.setHours(0, 0, 0, 0)
}
