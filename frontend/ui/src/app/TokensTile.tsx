import { formatTokenTotal } from "@novadeck/core/agents/stats"
import { tokenTotal } from "@novadeck/core/agents/telemetry"
import { convertTokenCost, measuredTokenCost } from "@novadeck/core/agents/token-costs"
import { tokensInPeriod, type TokenBucket } from "@novadeck/core/agents/token-history"
import {
  estimatedTokenCost,
  priceCurrency,
  type TokenPrice,
} from "@novadeck/core/agents/token-prices"
import { effectiveTokenPrice } from "@novadeck/core/agents/token-pricing"
import type { ExchangeRate } from "@novadeck/core/desktop/exchange-rate"
import { addTokenUsage, type TokenUsage } from "@novadeck/core/tokens"

import type { TokenRow } from "./quota-tokens"
import {
  detectOveruse,
  suggestAdvice,
  type AgentTokenSnapshot,
  type ModelCostEstimate,
  type OveruseAlert,
  type TokenAdvice,
} from "./tokens-advice"

export type TokensTileProps = {
  readonly rows: readonly TokenRow[]
  readonly buckets: readonly TokenBucket[]
  readonly prices: readonly TokenPrice[]
  readonly rate: ExchangeRate | undefined
  readonly now: number
  readonly onApplyAdvice?: (terminalId: string, advice: TokenAdvice) => void
}

const sumPeriod = (
  buckets: readonly TokenBucket[],
  now: number,
  days: 1 | 7,
): number | undefined => {
  const { totals } = tokensInPeriod(buckets, now, days)
  let sum = 0
  let any = false
  for (const usage of totals.values()) {
    const count = tokenTotal(usage)
    if (count !== undefined) {
      sum += count
      any = true
    }
  }
  return any ? sum : undefined
}

const formatMoney = (amount: number, currency: string): string =>
  new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount)

const snapshotOf = (row: TokenRow): AgentTokenSnapshot | null => {
  const usage = row.usage
  if (!usage?.usage) return null
  const input = usage.usage.input ?? 0
  const output = usage.usage.output ?? 0
  const contextShare =
    usage.context?.capacity && usage.context.capacity > 0
      ? Math.min(1, usage.context.occupied / usage.context.capacity)
      : null
  return {
    agentId: row.id,
    model: usage.tokenModel ?? usage.model ?? "inconnu",
    ...(row.source.startsWith("profile/") && { provider: row.source.slice("profile/".length) }),
    requests: input > 0 || output > 0 ? [{ input, output }] : [],
    ...(usage.usage.cacheRead !== undefined && { cacheRead: usage.usage.cacheRead }),
    totalInput: input,
    contextShare,
  }
}

const modelCostsFor = (
  usage: TokenUsage,
  models: readonly string[],
  prices: readonly TokenPrice[],
  rate: ExchangeRate | undefined,
  now: number,
): readonly ModelCostEstimate[] =>
  models.flatMap((model) => {
    const price = effectiveTokenPrice({ model, channel: "direct" }, prices)
    const raw = estimatedTokenCost(usage, price, now)
    if (!price || raw === undefined) return []
    const converted = convertTokenCost({ amount: raw, currency: priceCurrency(price) }, rate)
    return [{ model, estimatedCostUsd: converted.amount }]
  })

export const TokensTile = ({
  rows,
  buckets,
  prices,
  rate,
  now,
  onApplyAdvice,
}: TokensTileProps): React.JSX.Element => {
  let combined: TokenUsage | undefined
  for (const row of rows) {
    if (row.usage?.usage) combined = addTokenUsage(combined, row.usage.usage)
  }

  const input = combined?.input ?? 0
  const cacheRead = combined?.cacheRead ?? 0
  const cacheBase = input + cacheRead
  const cacheShare = cacheBase > 0 ? `${Math.round((cacheRead / cacheBase) * 100)} %` : "inconnue"

  const cost = measuredTokenCost(buckets, prices, rate, now)
  const dayTotal = sumPeriod(buckets, now, 1)
  const weekTotal = sumPeriod(buckets, now, 7)

  const analyses = rows.flatMap((row) => {
    const snapshot = snapshotOf(row)
    if (!snapshot) return []
    const alerts: readonly OveruseAlert[] = detectOveruse(snapshot)
    const candidateModels = [snapshot.model, "sonnet", "claude-sonnet-4-6", "gpt-6.1-terra"]
    const costs = row.usage?.usage
      ? modelCostsFor(row.usage.usage, candidateModels, prices, rate, now)
      : []
    const advice: readonly TokenAdvice[] = suggestAdvice(snapshot, costs)
    return [{ row, alerts, advice }]
  })

  const hasAlerts = analyses.some(({ alerts }) => alerts.length > 0)
  const hasAdvice = analyses.some(({ advice }) => advice.length > 0)

  return (
    <article className="home-bento-tile flex flex-col gap-2" aria-labelledby="tokens-title">
      <h2 id="tokens-title" className="home-bento-heading-note">
        Jetons et conseils
      </h2>
      {combined ? (
        <p className="home-bento-note-text">
          {`Entrée : ${formatTokenTotal(combined.input)} · Sortie : ${formatTokenTotal(combined.output)} · Cache lu : ${formatTokenTotal(combined.cacheRead)} · Cache écrit : ${formatTokenTotal(combined.cacheWrite)} · Part du cache : ${cacheShare}`}
        </p>
      ) : (
        <p className="home-bento-note-text">
          Aucune mesure de jetons disponible : aucune alerte inventée.
        </p>
      )}
      <p className="home-bento-note-text">
        {cost
          ? `Coût du jour : ${formatMoney(cost.amount, cost.currency)}${cost.subscription ? " (équivalent API)" : ""}`
          : "Coût du jour : inconnu"}
        {` · 24 h : ${formatTokenTotal(dayTotal)} · 7 j : ${formatTokenTotal(weekTotal)}`}
      </p>
      {hasAlerts && (
        <ul className="flex flex-col gap-1" aria-label="Alertes de surconsommation">
          {analyses.flatMap(({ row, alerts }) =>
            alerts.map((alert) => (
              <li key={`${row.id}-${alert.kind}`} data-severity={alert.severity}>
                <strong>{`${row.task} — ${alert.title}`}</strong>
                {` : ${alert.detail}`}
              </li>
            )),
          )}
        </ul>
      )}
      {hasAdvice && (
        <ul className="flex flex-col gap-1" aria-label="Recommandations">
          {analyses.flatMap(({ row, advice }) =>
            advice.map((item) => (
              <li key={`${row.id}-${item.kind}`} title={item.saving?.formula}>
                <span>{`${row.task} — ${item.title} : ${item.detail}`}</span>
                {item.saving && (
                  <span>
                    {` (gain estimé : -${item.saving.percent} %, -${item.saving.usd.toFixed(2)})`}
                  </span>
                )}
                {item.targetModel && onApplyAdvice && (
                  <button
                    type="button"
                    className="home-bento-note-btn ml-2"
                    onClick={() => onApplyAdvice(row.id, item)}
                  >
                    Appliquer
                  </button>
                )}
              </li>
            )),
          )}
        </ul>
      )}
    </article>
  )
}
