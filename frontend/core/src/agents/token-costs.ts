import type { ExchangeRate } from "../desktop/exchange-rate"
import { tokenDay } from "../tokens"
import { hour, minute } from "../units"
import { tokenFields, type TokenBucket } from "./token-history"
import {
  estimatedTokenCost,
  isMinimumCacheCost,
  priceCurrency,
  type PriceCurrency,
  type TokenPrice,
} from "./token-prices"
import { effectiveTokenPrice } from "./token-pricing"

export type TokenCost = { readonly amount: number; readonly currency: PriceCurrency }
export type MeasuredCost = TokenCost & {
  readonly perHour?: number
  readonly minimum: boolean
  readonly subscription: boolean
}

export const convertTokenCost = (cost: TokenCost, rate: ExchangeRate | undefined): TokenCost =>
  rate && cost.currency === "USD"
    ? { currency: "EUR", amount: cost.amount / rate.usdPerEuro }
    : cost

export const measuredTokenCost = (
  buckets: readonly TokenBucket[],
  overrides: readonly TokenPrice[],
  rate: ExchangeRate | undefined,
  now: number,
): MeasuredCost | undefined => {
  const today = tokenDay(now)
  let total: TokenCost | undefined
  let first = Infinity
  let last = -Infinity
  let minimum = false
  let subscription = false
  for (const bucket of buckets) {
    if ((bucket.lastSample ?? bucket.at) < today || bucket.at > now) continue
    if (!tokenFields.some((field) => (bucket.usage[field] ?? 0) > 0)) continue
    const identity = bucket.billing
    if (!identity?.model || !identity.channel) return undefined
    const price = effectiveTokenPrice(
      { model: identity.model, channel: identity.channel },
      overrides,
    )
    const amount = estimatedTokenCost(bucket.usage, price, bucket.at)
    if (price === undefined || amount === undefined) return undefined
    const cost = convertTokenCost({ amount, currency: priceCurrency(price) }, rate)
    if (total && total.currency !== cost.currency) return undefined
    total = { currency: cost.currency, amount: (total?.amount ?? 0) + cost.amount }
    first = Math.min(first, Math.max(today, bucket.firstSample ?? bucket.at))
    last = Math.max(last, bucket.lastSample ?? bucket.at)
    minimum ||= isMinimumCacheCost(bucket.usage, price)
    subscription ||= identity.subscription
  }
  if (!total) return undefined
  const duration = last - first
  return {
    ...total,
    minimum,
    subscription,
    ...(duration >= 15 * minute && { perHour: (total.amount * hour) / duration }),
  }
}
