import { agentStats, formatTokenTotal } from "@novadeck/core/agents/stats"
import { tokenTotal } from "@novadeck/core/agents/telemetry"
import { measuredTokenCost } from "@novadeck/core/agents/token-costs"
import {
  tokenHour,
  tokensInPeriod,
  type TokenBucket,
  type TokenPeriod,
} from "@novadeck/core/agents/token-history"
import type { TokenPrice } from "@novadeck/core/agents/token-prices"
import { tokenPriceNote } from "@novadeck/core/agents/token-pricing"
import type { AiProfileView, DeepSeekBalance } from "@novadeck/core/desktop/ai-profiles"
import type { ExchangeRate } from "@novadeck/core/desktop/exchange-rate"
import type { TokenUsage } from "@novadeck/core/tokens"
import { day, hour } from "@novadeck/core/units"
import { memo, useMemo, type CSSProperties } from "react"

import { useNow } from "../shell/useNow"
import { formatCost, rateTitle } from "./ProfileTokenCost"
import { cacheTokens, tokenSource, type TokenRow } from "./quota-tokens"
import { useAutomaticExchangeRate, useTokenHistory } from "./QuotaUsageProvider"

type Profiles = readonly AiProfileView[]

const noTokens = "Aucun historique de jetons sur cette période."
const nowLabel = "maintenant"
const bucketAge = (age: number, days: TokenPeriod): string =>
  age === 0 ? nowLabel : `il y a ${age} ${days === 1 ? "h" : age === 1 ? "jour" : "jours"}`
const thousands = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 })
const fractionalThousands = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 })
const chartCount = (count: number): string =>
  `${(count >= 1000 ? thousands : fractionalThousands).format(count / 1000)} k`

export const TokenCharts = memo(
  ({
    buckets,
    now,
    days,
    profiles,
  }: {
    buckets: readonly TokenBucket[]
    now: number
    days: TokenPeriod
    profiles: Profiles
  }): React.JSX.Element => {
    const { columns, totals } = useMemo(
      () => tokensInPeriod(buckets, now, days),
      [buckets, days, now],
    )
    const series = [...totals].flatMap(([source, usage]) => {
      const total = tokenTotal(usage)
      return total ? [{ source, usage, total, ...tokenSource(source, profiles) }] : []
    })
    const columnsWithTotals = columns.map(({ at, sources }) => ({
      at,
      sources,
      total: [...sources.values()].reduce((sum, usage) => sum + (tokenTotal(usage) ?? 0), 0),
    }))
    const columnMax = Math.max(...columnsWithTotals.map(({ total }) => total))
    const seriesMax = Math.max(0, ...series.map(({ total }) => total))
    const size = days === 1 ? hour : day
    return (
      <div className="token-charts">
        <section className="token-panel" aria-labelledby="token-timeline-title">
          <header className="token-chart-header">
            <h2 id="token-timeline-title">{days === 1 ? "Jetons par heure" : "Jetons par jour"}</h2>
            {series.length > 0 && (
              <ul className="token-chart-legend">
                {series.map(({ source, name, style }) => (
                  <li key={source} style={style}>
                    {name}
                  </li>
                ))}
              </ul>
            )}
          </header>
          {columnMax === 0 ? (
            <p className="token-chart-empty">{noTokens}</p>
          ) : (
            <>
              <div
                className="token-timeline"
                style={{ "--columns": columns.length } as CSSProperties}
              >
                {columnsWithTotals.map(({ at, sources, total }) => {
                  const age = Math.floor((now - at) / size)
                  const label = `${bucketAge(age, days)} : ${chartCount(total)} jetons`
                  if (!total) return <span aria-hidden="true" key={at} />
                  return (
                    <div
                      className="token-column"
                      key={at}
                      data-current={age === 0 || undefined}
                      tabIndex={0}
                      aria-label={label}
                      role="img"
                    >
                      <span className="token-column-tip" aria-hidden="true">
                        {label}
                      </span>
                      <span className="token-column-stack" aria-hidden="true">
                        {series.map(({ source, style }) => {
                          const count = tokenTotal(sources.get(source))
                          if (!count) return null
                          return (
                            <span
                              key={source}
                              style={{
                                ...style,
                                height: `${(count / columnMax) * 100}%`,
                              }}
                            />
                          )
                        })}
                      </span>
                    </div>
                  )
                })}
              </div>
              <div className="token-chart-axis" aria-hidden="true">
                <span>{bucketAge(days === 1 ? 24 : days, days)}</span>
                {days === 1 && (
                  <>
                    <span>18 h</span>
                    <span>12 h</span>
                    <span>6 h</span>
                  </>
                )}
                <span>{nowLabel}</span>
              </div>
            </>
          )}
        </section>
        <section className="token-panel" aria-labelledby="token-mix-title">
          <h2 id="token-mix-title">Entrée · sortie · cache</h2>
          {seriesMax === 0 ? (
            <p className="token-chart-empty">{noTokens}</p>
          ) : (
            <>
              <ul className="token-mix">
                {series.map(({ source, usage, total, name, style }) => {
                  const cache = cacheTokens(usage)
                  return (
                    <li key={source} style={style}>
                      <div className="token-mix-label">
                        <span>{name}</span>
                        <span>{chartCount(total)}</span>
                      </div>
                      <div
                        className="token-mix-track"
                        role="img"
                        aria-label={`Entrée ${formatTokenTotal(usage.input)}, sortie ${formatTokenTotal(usage.output)}, cache ${formatTokenTotal(cache)}`}
                      >
                        {[
                          ["input", usage.input],
                          ["output", usage.output],
                          ["cache", cache],
                        ].map(([part, count]) =>
                          typeof count === "number" && count > 0 ? (
                            <span
                              key={part}
                              data-part={part}
                              style={{ width: `${(count / seriesMax) * 100}%` }}
                            />
                          ) : null,
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
              <p className="token-mix-key">Plein = entrée · moyen = sortie · pâle = cache</p>
            </>
          )}
        </section>
      </div>
    )
  },
)

export const QuotaTokenCharts = ({
  days,
  profiles,
}: {
  days: TokenPeriod
  profiles: Profiles
}): React.JSX.Element => {
  const buckets = useTokenHistory()
  const now = tokenHour(useNow(1000))
  return <TokenCharts buckets={buckets} now={now} days={days} profiles={profiles} />
}

export const TokenTable = ({
  rows,
  prices,
  profiles,
  manualRate,
}: {
  rows: readonly TokenRow[]
  prices: readonly TokenPrice[]
  profiles: Profiles
  manualRate?: ExchangeRate | undefined
}): React.JSX.Element => {
  const automatic = useAutomaticExchangeRate()
  const rate = manualRate ?? automatic
  const now = useNow(1000)
  const buckets = useTokenHistory()
  const byTerminal = useMemo(() => {
    const groups = new Map<string, TokenBucket[]>()
    for (const bucket of buckets) {
      const terminal = bucket.billing?.terminal
      if (terminal === undefined) continue
      const group = groups.get(terminal) ?? []
      group.push(bucket)
      groups.set(terminal, group)
    }
    return groups
  }, [buckets])
  return (
    <section className="token-panel token-table-panel" aria-label="Jetons par session" tabIndex={0}>
      <table className="token-table">
        <thead>
          <tr>
            {["Agent", "Tâche", "Entrée", "Sortie", "Cache", "Contexte", "Coût du jour"].map(
              (heading) => (
                <th key={heading} scope="col">
                  {heading}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={7}>Aucune session d’agent.</td>
            </tr>
          )}
          {rows.map(({ id, source, task, usage }) => {
            const { name, style } = tokenSource(source, profiles)
            const model =
              usage?.model ?? profiles.find((profile) => source === `profile/${profile.id}`)?.model
            const samples = byTerminal.get(id) ?? []
            const cost = measuredTokenCost(samples, prices, rate, now)
            const notes = new Set(
              samples.flatMap(({ billing }) => {
                if (!billing?.model || !billing.channel) return []
                const note = tokenPriceNote({ model: billing.model, channel: billing.channel })
                return note ? [note] : []
              }),
            )
            const costTip = [
              rateTitle(rate, Boolean(manualRate)),
              ...(cost?.minimum ? ["Au minimum : durée de cache inconnue."] : []),
              ...notes,
            ].join("\n")
            const context = agentStats(usage)?.context
            return (
              <tr key={id} style={style}>
                <th scope="row">
                  {name}
                  {model && <small title={model}>{model}</small>}
                </th>
                <td>{task || "—"}</td>
                <td>{formatTokenTotal(usage?.usage?.input)}</td>
                <td>{formatTokenTotal(usage?.usage?.output)}</td>
                <td>{formatTokenTotal(cacheTokens(usage?.usage))}</td>
                <td>
                  {context?.share == null ? (
                    (context?.label ?? "—")
                  ) : (
                    <span className="token-context">
                      <span className="token-context-track" aria-hidden="true">
                        <span style={{ width: `${context.share * 100}%` }} />
                      </span>
                      {context.label}
                    </span>
                  )}
                </td>
                <td title={cost ? costTip : undefined}>
                  {cost ? (
                    <>
                      {`${formatCost(cost)} · mesuré`}
                      {cost.subscription && <small> · équivalent API</small>}
                      {cost.perHour !== undefined && (
                        <small>{` · ${formatCost({ ...cost, amount: cost.perHour })}/h`}</small>
                      )}
                    </>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

// The balance as a line: amounts as the provider gives them, or why it is unknown.
export const balanceText = (balance: DeepSeekBalance | undefined): string =>
  balance === undefined
    ? "Solde : …"
    : balance.ok
      ? `Solde : ${balance.balances.map(({ currency, total }) => `${total.replace(".", ",")} ${currency}`).join(" · ")}`
      : `Solde : inconnu (${balance.reason})`

export const TokenProfileCard = ({
  name,
  style,
  usage,
  deepseek,
  credit,
  balance,
}: {
  name: string
  style: CSSProperties
  usage: TokenUsage | undefined
  deepseek: boolean
  credit?: number | undefined
  balance?: DeepSeekBalance | undefined
}): React.JSX.Element =>
  deepseek && credit !== undefined ? (
    <article className="quota-card quota-profile" style={style}>
      <header>
        <h2>{name}</h2>
        <span>crédit</span>
      </header>
      <QuotaMeter
        percent={Math.round(credit * 100)}
        style={
          { "--quota-fill": "var(--quota-ok)", "--quota-used": `${credit * 100}%` } as CSSProperties
        }
        ceiling="le crédit"
      />
      <p className="quota-countdown">Crédit prépayé</p>
      <p className="quota-projection">Pas de remise à zéro</p>
    </article>
  ) : (
    <article className="quota-card quota-profile" style={style}>
      <header>
        <h2>{name}</h2>
      </header>
      <p>
        <strong>{formatTokenTotal(tokenTotal(usage))}</strong> jetons
      </p>
      {deepseek && <p>{balanceText(balance)}</p>}
    </article>
  )

export const QuotaMeter = ({
  percent,
  style,
  ceiling,
}: {
  percent: number
  style: CSSProperties
  ceiling?: string | undefined
}): React.JSX.Element => (
  <div className="quota-meter">
    <div className="quota-ring" style={style} aria-hidden="true">
      <span>{percent}%</span>
    </div>
    <div className="quota-used">
      <span>utilisé</span>
      <strong>{percent} %</strong>
      {ceiling && <span>sur {ceiling}</span>}
    </div>
  </div>
)
