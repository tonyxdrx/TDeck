import type { AgentAccount, UsageWindow } from "@novadeck/core/agents/account-usage"
import type { CSSProperties } from "react"

import {
  formatCountdown,
  percentUsed,
  QuotaCountdown,
  quotaStyle,
  windowLabel,
} from "../shell/quota-display"
import { useUiState, useWorkspaceState } from "./controller/context"
import { historyKey, quotaProjection, type QuotaHistory } from "./quota-history"
import { useQuotaHistory, useQuotaUsage } from "./QuotaUsageProvider"
import { sameItems } from "./selectors"

const unavailableProviders = [
  { id: "gemini", name: "Gemini" },
  { id: "deepseek", name: "DeepSeek" },
] as const

const agentStyle = (program: string): CSSProperties =>
  ({
    "--quota-agent": `var(--agent-${program === "agy" ? "gemini" : program}, var(--color-ink))`,
  }) as CSSProperties

const QuotaCard = ({
  account,
  window,
  projection,
}: {
  account: AgentAccount
  window: UsageWindow
  projection: number | undefined
}): React.JSX.Element => (
  <article className="quota-card" style={agentStyle(account.program)}>
    <header>
      <h2>{account.name}</h2>
      <span>{windowLabel(window)}</span>
    </header>
    <div className="quota-ring" style={quotaStyle(window)}>
      <span>{percentUsed(window)} %</span>
    </div>
    {window.resetsAt === null ? (
      <p className="quota-countdown">Réinitialisation inconnue</p>
    ) : (
      <QuotaCountdown at={window.resetsAt} />
    )}
    <p className="quota-projection">
      {projection === undefined
        ? "Rythme inconnu"
        : `Au rythme actuel · plein dans ${formatCountdown(projection)}`}
    </p>
  </article>
)

export const QuotaCards = ({
  accounts,
  unavailable,
  history,
}: {
  accounts: readonly AgentAccount[]
  unavailable: readonly (typeof unavailableProviders)[number][]
  history: QuotaHistory
}): React.JSX.Element =>
  accounts.length || unavailable.length ? (
    <div className="quota-cards">
      {accounts.flatMap((account) =>
        account.windows.map((window) => (
          <QuotaCard
            key={`${account.program}/${window.key}`}
            account={account}
            window={window}
            projection={quotaProjection(history.get(historyKey(account.program, window)) ?? [])}
          />
        )),
      )}
      {unavailable.map(({ id, name }) => (
        <article className="quota-card" key={id} style={agentStyle(id)}>
          <header>
            <h2>{name}</h2>
          </header>
          <p>Non disponible</p>
        </article>
      ))}
    </div>
  ) : (
    <p>Aucune fenêtre de quota disponible.</p>
  )

export const QuotasScreen = (): React.JSX.Element => {
  const { accounts } = useQuotaUsage()
  const history = useQuotaHistory()
  const profiles = useUiState((state) => state.aiProfiles)
  const knownPrograms = useWorkspaceState(
    (workspace) =>
      unavailableProviders
        .filter(({ id }) =>
          workspace.projects.some((project) =>
            project.history.some((session) =>
              session.state.roster.terminals.some(
                ({ process, restoredProcess }) => process === id || restoredProcess === id,
              ),
            ),
          ),
        )
        .map(({ id }) => id),
    sameItems,
  )
  const unavailable = unavailableProviders.filter(
    ({ id }) =>
      !accounts.some(
        ({ windows, program }) =>
          program === id ||
          (id === "gemini" &&
            program === "agy" &&
            windows.some(({ scope }) => scope?.toLowerCase().includes(id))),
      ) &&
      (knownPrograms.includes(id) ||
        profiles.some(
          ({ provider, model }) => provider === id || model.toLowerCase().includes(id),
        )),
  )
  return (
    <section className="main-area quotas-screen min-w-0 flex-1" aria-labelledby="quotas-title">
      <header className="quotas-heading">
        <h1 id="quotas-title">Quotas &amp; jetons</h1>
        <p>Vue détaillée, mise à jour en direct</p>
      </header>
      <QuotaCards accounts={accounts} unavailable={unavailable} history={history} />
    </section>
  )
}
