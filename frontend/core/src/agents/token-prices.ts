import type { TokenUsage } from "../tokens"
import { tokenFields } from "./token-history"

export type TokenPrice = TokenUsage & { readonly model: string }

export const tokenPricesOf = (value: unknown): readonly TokenPrice[] => {
  if (!Array.isArray(value)) return []
  const prices = new Map<string, TokenPrice>()
  for (const entry of value) {
    if (typeof entry?.model !== "string" || !entry.model.trim()) continue
    const price: TokenPrice = { model: entry.model.trim() }
    for (const field of tokenFields) {
      const rate: unknown = entry[field]
      if (typeof rate === "number" && Number.isFinite(rate) && rate >= 0) price[field] = rate
    }
    if (tokenFields.some((field) => price[field] !== undefined)) prices.set(price.model, price)
  }
  return [...prices.values()]
}

export const estimatedTokenCost = (
  usage: TokenUsage | undefined,
  price: TokenPrice | undefined,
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
    cost = (cost ?? 0) + (count / 1_000_000) * rate
  }
  return cost !== undefined && Number.isFinite(cost) ? cost : undefined
}
