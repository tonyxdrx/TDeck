import { formatTokenTotal } from "@novadeck/core/agents/stats"
import { tokenDay, tokenTotal } from "@novadeck/core/agents/telemetry"
import { convertTokenCost, measuredTokenCost } from "@novadeck/core/agents/token-costs"
import { tokensInPeriod, type TokenBucket } from "@novadeck/core/agents/token-history"
import {
  billingModel,
  estimatedTokenCost,
  priceCurrency,
  type TokenPrice,
} from "@novadeck/core/agents/token-prices"
import { effectiveTokenPrice } from "@novadeck/core/agents/token-pricing"
import type { ExchangeRate } from "@novadeck/core/desktop/exchange-rate"
import { addTokenUsage, type TokenUsage } from "@novadeck/core/tokens"
import { day } from "@novadeck/core/units"

import type { TokenRow } from "./quota-tokens"
import { noTokenSamples, requestPace, type TokenSamples } from "./token-samples"
import {
  defaultAdviceThresholds,
  detectOveruse,
  downgradeModel,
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
  readonly samples?: TokenSamples
  // Tokens every agent used today, and the day's budget where one is set.
  readonly dayTokens?: number | undefined
  readonly dayBudget?: number | undefined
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

// Fewer requests than this say nothing of "most" of them.
const fewestRequests = 5

const snapshotOf = (
  row: TokenRow,
  samples: TokenSamples,
  now: number,
): AgentTokenSnapshot | null => {
  const usage = row.usage
  if (!usage?.usage) return null
  const input = usage.usage.input ?? 0
  const requests = samples.get(row.id)?.samples ?? []
  const pace = requestPace(requests, now, defaultAdviceThresholds.loopRpm)
  const contextShare =
    usage.context?.capacity && usage.context.capacity > 0
      ? Math.min(1, usage.context.occupied / usage.context.capacity)
      : null
  return {
    agentId: row.id,
    model: billingModel(usage.tokenModel ?? usage.model ?? "inconnu"),
    ...(row.source.startsWith("profile/") && { provider: row.source.slice("profile/".length) }),
    requests: requests.length >= fewestRequests ? requests : [],
    ...(usage.context && { contextTokens: usage.context.occupied }),
    ...(pace && { requestsPerMinute: pace.perMinute, highRateMinutes: pace.minutes }),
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
    return [{ model, estimatedCost: converted.amount, currency: converted.currency }]
  })

export const TokensTile = ({
  rows,
  buckets,
  prices,
  rate,
  now,
  samples = noTokenSamples,
  dayTokens,
  dayBudget,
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
    const snapshot = snapshotOf(row, samples, now)
    if (!snapshot) return []
    const alerts: readonly OveruseAlert[] = detectOveruse(snapshot)
    const lighter = downgradeModel(snapshot.model)
    const candidateModels = lighter ? [snapshot.model, lighter] : [snapshot.model]
    const costs = row.usage?.usage
      ? modelCostsFor(row.usage.usage, candidateModels, prices, rate, now)
      : []
    const advice: readonly TokenAdvice[] = suggestAdvice(snapshot, costs)
    return [{ row, alerts, advice }]
  })

  // The budget is the whole day's, every agent together.
  const dayAlerts = detectOveruse({
    agentId: "day",
    model: "",
    requests: [],
    ...(dayTokens !== undefined && { dayUsed: dayTokens }),
    ...(dayBudget !== undefined && { dailyBudget: dayBudget }),
    dayProgress: (now - tokenDay(now)) / day,
  })
  const hasAlerts = dayAlerts.length > 0 || analyses.some(({ alerts }) => alerts.length > 0)
  const uncounted = rows.filter(({ usage }) => usage?.usage && usage.requests === undefined)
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
      {uncounted.length > 0 && (
        <p className="home-bento-note-text">
          {`Nombre de requêtes inconnu, boucles non surveillées : ${uncounted.map(({ task }) => task).join(", ")}`}
        </p>
      )}
      {hasAlerts && (
        <ul className="flex flex-col gap-1" aria-label="Alertes de surconsommation">
          {dayAlerts.map((alert) => (
            <li key={`day-${alert.kind}`} data-severity={alert.severity}>
              <strong>{alert.title}</strong>
              {` : ${alert.detail}`}
            </li>
          ))}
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
                    {` (gain estimé : -${item.saving.percent} %, -${formatMoney(item.saving.amount, item.saving.currency)})`}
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
