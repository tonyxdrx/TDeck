import type { AgentAccount } from "@novadeck/core/agents/account-usage"
import { formatTokenTotal } from "@novadeck/core/agents/stats"
import { inboxType, type InboxRow } from "@novadeck/core/inbox"
import type { ReactNode } from "react"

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

export const RightPanel = ({
  accounts,
  screen,
  tokens,
  details,
  notifications,
  openNotification,
  graphify,
}: {
  accounts: readonly AgentAccount[]
  screen?: ViewKey
  tokens?: number | undefined
  details: ReactNode
  notifications: readonly InboxRow[]
  openNotification?: ((id: string) => void) | null
  graphify?: ReactNode
}): React.JSX.Element => {
  const entry = useStaggeredEntry<HTMLElement>(":scope > h2, :scope > p, :scope > ul > li", screen)
  const busiest = busiestWindows(accounts).slice(0, 2)
  const latest = notifications.toSorted((a, b) => b.at - a.at).slice(0, 3)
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
      <section className="right-panel-card" aria-labelledby="right-panel-tokens">
        <header>
          <h2 id="right-panel-tokens">Jetons du jour</h2>
          <span>{formatTokenTotal(tokens)}</span>
        </header>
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
