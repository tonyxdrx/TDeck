import type { AgentAccount } from "@novadeck/core/agents/account-usage"
import { formatTokenTotal } from "@novadeck/core/agents/stats"
import { inboxType, type InboxRow } from "@novadeck/core/inbox"
import type { CSSProperties, ReactNode } from "react"

import { subjectOf } from "../inbox/inbox-text"
import { useStaggeredEntry } from "../layouts/staggered-entry"
import type { ViewKey } from "../theme/view-theme"
import {
  busiestWindows,
  percentUsed,
  QuotaCountdown,
  quotaStyle,
  windowLabel,
} from "./quota-display"

export type TokenSegment = {
  readonly id: string
  readonly label: string
  readonly share: number
  readonly style: CSSProperties
}

const sparklinePoints = (hourly: readonly number[]): string => {
  if (hourly.length === 0) return ""
  const max = Math.max(...hourly, 1)
  const step = hourly.length > 1 ? 254 / (hourly.length - 1) : 254
  return hourly
    .map((value, index) => {
      const x = Math.round(index * step * 10) / 10
      const y = Math.round((42 - (value / max) * 36) * 10) / 10
      return `${x},${y}`
    })
    .join(" ")
}

export const RightPanel = ({
  accounts,
  screen,
  tokens,
  tokenSegments,
  tokenBudget,
  tokenHourly,
  details,
  notifications,
  openNotification,
  graphify,
}: {
  accounts: readonly AgentAccount[]
  screen?: ViewKey
  tokens?: number | undefined
  tokenSegments?: readonly TokenSegment[]
  tokenBudget?: number | undefined
  tokenHourly?: readonly number[]
  details: ReactNode
  notifications: readonly InboxRow[]
  openNotification?: ((id: string) => void) | null
  graphify?: ReactNode
}): React.JSX.Element => {
  const entry = useStaggeredEntry<HTMLElement>(":scope > h2, :scope > p, :scope > ul > li", screen)
  const busiest = busiestWindows(accounts).slice(0, 2)
  const latest = notifications.toSorted((a, b) => b.at - a.at).slice(0, 3)
  const budgetPct =
    tokenBudget !== undefined && tokenBudget > 0 && tokens !== undefined
      ? Math.round((tokens / tokenBudget) * 100)
      : undefined
  const hasHourly = Boolean(tokenHourly && tokenHourly.some((value) => value > 0))
  return (
    <aside className="right-panel" aria-label="Suivi de l’espace de travail">
      <section className="right-panel-card" aria-labelledby="right-panel-quotas">
        <header>
          <h2 id="right-panel-quotas">Quotas</h2>
          {details}
        </header>
        {busiest.length === 0 && <p>Aucune fenêtre disponible.</p>}
        {busiest.map(({ program, name, window }) => (
          <div className="right-panel-quota" key={program} style={quotaStyle(window)}>
            <div className="right-panel-quota-label">
              <span>
                {name} · {windowLabel(window)}
              </span>
              <strong>{percentUsed(window)} %</strong>
            </div>
            <div className="right-panel-quota-track" aria-hidden="true">
              <div />
            </div>
            {window.resetsAt === null ? (
              <p className="quota-countdown">Réinitialisation inconnue</p>
            ) : (
              <QuotaCountdown at={window.resetsAt} prefix="réinitialisation dans " />
            )}
          </div>
        ))}
      </section>
      <section className="right-panel-card right-panel-tokens" aria-labelledby="right-panel-tokens">
        <header>
          <h2 id="right-panel-tokens">Jetons du jour</h2>
          <span className="right-panel-tokens-total">{formatTokenTotal(tokens)}</span>
        </header>
        {tokenSegments && tokenSegments.length > 0 && (
          <div className="right-panel-tokens-bar" aria-hidden="true">
            {tokenSegments.map((segment) => (
              <span
                key={segment.id}
                style={{ ...segment.style, width: `${segment.share}%` }}
                title={`${segment.label} · ${Math.round(segment.share)} %`}
              />
            ))}
          </div>
        )}
        {budgetPct !== undefined && tokenBudget !== undefined && (
          <p className="right-panel-tokens-budget">
            {`${budgetPct} % du budget quotidien (${formatTokenTotal(tokenBudget)} jetons)`}
          </p>
        )}
        {hasHourly && tokenHourly && (
          <svg
            className="right-panel-tokens-spark"
            width="254"
            height="46"
            viewBox="0 0 254 46"
            aria-hidden="true"
          >
            <polyline points={sparklinePoints(tokenHourly)} />
          </svg>
        )}
      </section>
      {graphify}
      <section ref={entry} className="right-panel-card" aria-labelledby="right-panel-notifications">
        <h2 id="right-panel-notifications">Notifications</h2>
        {latest.length === 0 ? (
          <p>Aucune notification.</p>
        ) : (
          <ul>
            {latest.map((row) => {
              const subject = subjectOf(row).replaceAll("`", "")
              const type = inboxType(row)
              const waiting = !row.settled && !row.snoozed && (type === "ask" || type === "unblock")
              return (
                <li key={row.id}>
                  {waiting && <span className="status-dot is-live" aria-hidden="true" />}
                  {openNotification ? (
                    <button type="button" onClick={() => openNotification(row.id)} title={subject}>
                      {subject}
                    </button>
                  ) : (
                    subject
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </aside>
  )
}
