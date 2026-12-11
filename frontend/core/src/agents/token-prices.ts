import type { AiProfile } from "../desktop/ai-profiles"
import type { TokenUsage } from "../tokens"
import type { AgentUsage } from "../types"
import { tokenFields } from "./token-history"

export type PriceChannel = "direct" | "ollama"
export type PriceCurrency = "USD" | "EUR"
export type TokenPrice = Pick<TokenUsage, "input" | "output" | "cacheRead"> & {
  readonly model: string
  channel?: PriceChannel
  currency?: PriceCurrency
  cacheWrite?: number | null | undefined
  cacheWrite1h?: number
}

export const priceFields = [...tokenFields, "cacheWrite1h"] as const
export const priceChannel = (price: TokenPrice): PriceChannel => price.channel ?? "direct"
// Prices saved before the default catalogue were entered in euros.
export const priceCurrency = (price: TokenPrice): PriceCurrency => price.currency ?? "EUR"
export const priceKey = (price: TokenPrice): string =>
  `${priceChannel(price)}/${billingModel(price.model)}`

const claudeDisplayModels: Readonly<Record<string, string>> = {
  "Fable 5.2": "claude-fable-5-2",
  "Opus 5.5": "claude-opus-5-5",
  "Opus 5": "claude-opus-5",
  "Sonnet 5.5": "claude-sonnet-5-5",
  "Sonnet 5": "claude-sonnet-5",
  "Sonnet 4.6": "claude-sonnet-4-6",
  "Haiku 5.5": "claude-haiku-5-5",
  "Haiku 4.5": "claude-haiku-4-5",
}

export const billingModel = (model: string): string =>
  Object.hasOwn(claudeDisplayModels, model) ? claudeDisplayModels[model]! : model

export const profileChannel = (provider: AiProfile["provider"]): PriceChannel | undefined => {
  if (provider === "ollama") return "ollama"
  if (["deepseek", "kimi", "glm", "minimax", "qwen"].some((direct) => direct === provider))
    return "direct"
  return undefined
}

export const hasSubscriptionWindow = (usage: AgentUsage | undefined): boolean =>
  usage?.limits.some(
    ({ minutes, resetsAt }) => minutes !== null && minutes > 0 && resetsAt !== null,
  ) ?? false

export const migrateLegacyTokenPrices = (
  prices: readonly TokenPrice[],
  usdPerEuro: number,
): readonly TokenPrice[] =>
  prices.map((price) => {
    if (priceCurrency(price) === "USD") return price
    const converted: TokenPrice = { ...price, currency: "USD" }
    for (const field of priceFields) {
      const value = price[field]
      if (typeof value === "number") converted[field] = value * usdPerEuro
    }
    return converted
  })

export const tokenPricesOf = (value: unknown): readonly TokenPrice[] => {
  if (!Array.isArray(value)) return []
  const prices = new Map<string, TokenPrice>()
  for (const entry of value) {
    if (typeof entry?.model !== "string" || !entry.model.trim()) continue
    const price: TokenPrice = { model: entry.model.trim() }
    if (entry.channel === "direct" || entry.channel === "ollama") price.channel = entry.channel
    if (entry.currency === "USD" || entry.currency === "EUR") price.currency = entry.currency
    if (entry.cacheWrite === null) price.cacheWrite = null
    for (const field of priceFields) {
      const rate: unknown = entry[field]
      if (typeof rate === "number" && Number.isFinite(rate) && rate >= 0) price[field] = rate
    }
    if (priceFields.some((field) => price[field] !== undefined)) prices.set(priceKey(price), price)
  }
  return [...prices.values()]
}

export const isOffPeak = (price: TokenPrice, at: number): boolean => {
  const date = new Date(at)
  const weekday = date.getUTCDay() >= 1 && date.getUTCDay() <= 5
  const hour = date.getUTCHours()
  if (priceChannel(price) === "ollama") {
    return (
      (price.model === "deepseek-v4-pro" || price.model === "deepseek-v4.1-flash") &&
      !(weekday && hour >= 12 && hour < 18)
    )
  }
  return (
    (price.model === "deepseek-flash" || price.model === "deepseek-v4-pro") &&
    !(weekday && ((hour >= 1 && hour < 4) || (hour >= 6 && hour < 10)))
  )
}

export const estimatedTokenCost = (
  usage: TokenUsage | undefined,
  price: TokenPrice | undefined,
  at?: number,
): number | undefined => {
  if (!price || !usage) return undefined
  let cost: number | undefined
  for (const field of tokenFields) {
    const count = usage[field]
    if (count === undefined) continue
    const rate = price[field]
    if (rate === undefined) {
      if (count > 0) return undefined
      continue
    }
    const longer =
      field === "cacheWrite" && rate !== null && price.cacheWrite1h !== undefined
        ? Math.min(count, usage.cacheWrite1h ?? 0)
        : 0
    cost =
      (cost ?? 0) +
      ((count - longer) * (rate ?? 0) + longer * (price.cacheWrite1h ?? 0)) / 1_000_000
  }
  if (cost === undefined || !Number.isFinite(cost)) return undefined
  return at !== undefined && isOffPeak(price, at) ? cost / 2 : cost
}

export const isMinimumCacheCost = (usage: TokenUsage, price: TokenPrice): boolean =>
  price.cacheWrite1h !== undefined &&
  (usage.cacheWrite ?? 0) > (usage.cacheWrite5m ?? 0) + (usage.cacheWrite1h ?? 0)

const hourlyProfiles = {
  bas: { cacheRead: 1_800_000, uncached: 200_000, output: 20_000 },
  moyen: { cacheRead: 9_000_000, uncached: 1_000_000, output: 100_000 },
  eleve: { cacheRead: 38_000_000, uncached: 2_000_000, output: 400_000 },
}

export const hourlyTokenEstimate = (
  price: TokenPrice,
  level: keyof typeof hourlyProfiles,
  at?: number,
): number | undefined => {
  const { cacheRead, uncached, output } = hourlyProfiles[level]
  const usage =
    price.cacheWrite == null
      ? { input: uncached, cacheRead, output }
      : { cacheWrite: uncached, cacheRead, output }
  return estimatedTokenCost(usage, price, at)
}
