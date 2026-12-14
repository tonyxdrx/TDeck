import "./quotas.css"
import type { AgentAccount, UsageWindow } from "@novadeck/core/agents/account-usage"
import { tokenPeriods, type TokenPeriod } from "@novadeck/core/agents/token-history"
import type { DeepSeekBalance } from "@novadeck/core/desktop/ai-profiles"
import { day, minute } from "@novadeck/core/units"
import { useEffect, useState, type CSSProperties, type ReactNode } from "react"

import { useStaggeredEntry } from "../layouts/staggered-entry"
import {
  formatCountdown,
  percentUsed,
  QuotaCountdown,
  quotaStyle,
  windowLabel,
} from "../shell/quota-display"
import { useUiState, useWorkspaceServices, useWorkspaceState } from "./controller/context"
import { useStoreSelector } from "./controller/useStoreSelector"
import { historyKey, quotaPace, type QuotaHistory, type QuotaPace } from "./quota-history"
import {
  isDeepSeek,
  profileCredits,
  profileTotals,
  tokenRows,
  tokenSource,
  type TokenSeat,
} from "./quota-tokens"
import {
  balanceText,
  QuotaMeter,
  QuotaTokenCharts,
  TokenProfileCard,
  TokenTable,
} from "./QuotaTokenDetails"
import { useQuotaHistory, useQuotaUsage } from "./QuotaUsageProvider"

const unavailableProviders = [
  { id: "gemini", name: "Gemini" },
  { id: "deepseek", name: "DeepSeek" },
] as const

const agentStyle = (program: string): CSSProperties =>
  ({
    "--quota-agent": `var(--agent-${program === "agy" ? "gemini" : program}, var(--color-ink))`,
  }) as CSSProperties

const paceLabel = (pace: QuotaPace): string => {
  switch (pace.kind) {
    case "unknown":
      return "Rythme inconnu"
    case "margin":
      return "Large marge"
    case "lasting":
      return "Tient jusqu’à la remise à zéro"
    case "full":
      return "Plafond atteint"
    case "filling":
      return `Au rythme actuel : plein dans ${formatCountdown(
        Math.max(1, Math.round(pace.remaining / minute)) * minute,
      ).replace(/ 00 s$/, "")}`
  }
}

const QuotaCard = ({
  account,
  window,
  pace,
}: {
  account: AgentAccount
  window: UsageWindow
  pace: QuotaPace
}): React.JSX.Element => {
  const gemini = account.program === "agy" && window.scope === "Gemini"
  const length = window.minutes === null ? null : window.minutes * minute
  const dayLabel = length === day ? "jour" : length === 7 * day ? "semaine" : null
  const subtitle =
    (gemini || window.scope === undefined) && length !== null
      ? (dayLabel ?? `fenêtre ${windowLabel({ ...window, label: window.name })}`)
      : windowLabel(window)
  const ceiling = dayLabel
    ? `la ${dayLabel === "jour" ? "journée" : dayLabel}`
    : length === null
      ? undefined
      : "la fenêtre"
  return (
    <article className="quota-card" style={agentStyle(account.program)}>
      <header>
        <h2>{gemini ? "Gemini" : account.program === "claude" ? "Claude" : account.name}</h2>
        <span>{subtitle}</span>
      </header>
      <QuotaMeter percent={percentUsed(window)} style={quotaStyle(window)} ceiling={ceiling} />
      {window.resetsAt === null ? (
        <p className="quota-countdown">Réinitialisation inconnue</p>
      ) : (
        <QuotaCountdown at={window.resetsAt} />
      )}
      <p
        className="quota-projection"
        data-alert={pace.kind === "filling" || pace.kind === "full" || undefined}
      >
        {paceLabel(pace)}
      </p>
    </article>
  )
}

export const QuotaCards = ({
  accounts,
  unavailable,
  history,
  profiles,
  balance,
}: {
  accounts: readonly AgentAccount[]
  unavailable: readonly (typeof unavailableProviders)[number][]
  history: QuotaHistory
  profiles?: readonly ReactNode[]
  balance?: DeepSeekBalance | undefined
}): React.JSX.Element => {
  const entry = useStaggeredEntry<HTMLDivElement>(":scope > .quota-card")
  return accounts.length || unavailable.length || profiles?.length ? (
    <div ref={entry} className="quota-cards">
      {accounts.flatMap((account) =>
        account.windows.map((window) => (
          <QuotaCard
            key={`${account.program}/${window.key}`}
            account={account}
            window={window}
            pace={quotaPace(window, history.get(historyKey(account.program, window)) ?? [])}
          />
        )),
      )}
      {unavailable.map(({ id, name }) => (
        <article className="quota-card" key={id} style={agentStyle(id)}>
          <header>
            <h2>{name}</h2>
          </header>
          <p>
            {id === "deepseek" && balance !== undefined ? balanceText(balance) : "Non disponible"}
          </p>
        </article>
      ))}
      {profiles}
    </div>
  ) : (
    <p>Aucune fenêtre de quota disponible.</p>
  )
}

export const QuotasScreen = (): React.JSX.Element => {
  const { accounts } = useQuotaUsage()
  const history = useQuotaHistory()
  const { backend } = useWorkspaceServices()
  const profiles = useUiState((state) => state.aiProfiles)
  const prices = useUiState((state) => state.preferences.tokenPrices)
  const manualRate = useUiState((state) => state.preferences.manualExchangeRate)
  const [period, setPeriod] = useState<TokenPeriod>(1)
  // The main process reads the balance and keeps it five minutes: opening the screen asks.
  const [asked, setBalance] = useState<DeepSeekBalance>()
  const hasDeepSeek = profiles.some((profile) => isDeepSeek(profile, profile.id))
  const ask = backend.deepseekBalance
  const balance = ask ? asked : { ok: false as const, reason: "indisponible ici" }
  useEffect(() => {
    if (!hasDeepSeek || !ask) return
    let active = true
    void ask().then(
      (answer) => active && setBalance(answer),
      () => active && setBalance({ ok: false, reason: "lecture impossible" }),
    )
    return () => {
      active = false
    }
  }, [ask, hasDeepSeek])
  const seats = useWorkspaceState<readonly TokenSeat[]>(
    ({ projects }) =>
      projects.flatMap((project) =>
        project.history.flatMap((session) =>
          session.state.roster.terminals.map((terminal) => ({
            context: `${project.id}/${session.id}`,
            terminal,
          })),
        ),
      ),
    (a, b) =>
      a.length === b.length &&
      a.every((seat, i) => seat.context === b[i]?.context && seat.terminal === b[i]?.terminal),
  )
  const rows = useStoreSelector(
    backend.telemetry,
    (telemetry) => tokenRows(seats, telemetry),
    (a, b) =>
      a.length === b.length &&
      a.every(
        (row, i) =>
          row.id === b[i]?.id &&
          row.task === b[i]?.task &&
          row.source === b[i]?.source &&
          row.usage === b[i]?.usage,
      ),
  )
  const credits = profileCredits(rows)
  const cards = [...profileTotals(rows)].map(([source, usage]) => {
    const id = source.slice("profile/".length)
    const deepseek = isDeepSeek(
      profiles.find((profile) => profile.id === id),
      id,
    )
    return {
      source,
      usage,
      deepseek,
      credit: credits.get(source),
      balance,
      ...tokenSource(source, profiles),
    }
  })
  const unavailable = unavailableProviders.filter(
    ({ id }) =>
      (id !== "deepseek" || !cards.some(({ deepseek }) => deepseek)) &&
      !accounts.some(
        ({ windows, program }) =>
          program === id ||
          (id === "gemini" &&
            program === "agy" &&
            windows.some(({ scope }) => scope?.toLowerCase().includes(id))),
      ) &&
      (seats.some(({ terminal }) => terminal.process === id || terminal.restoredProcess === id) ||
        profiles.some(
          ({ provider, model }) => provider === id || model.toLowerCase().includes(id),
        )),
  )
  return (
    <section
      className="main-area quotas-screen min-w-0 flex-1"
      data-workspace-area
      aria-labelledby="quotas-title"
    >
      <header className="quotas-heading">
        <h1 id="quotas-title">Quotas &amp; jetons</h1>
        <p>vue détaillée, mise à jour en direct</p>
        <div className="token-period" role="group" aria-label="Période des graphiques">
          {tokenPeriods.map((days) => (
            <button
              type="button"
              key={days}
              aria-pressed={period === days}
              onClick={() => setPeriod(days)}
            >
              {days === 1 ? "24 h" : `${days} jours`}
            </button>
          ))}
        </div>
      </header>
      <QuotaCards
        accounts={accounts}
        unavailable={unavailable}
        history={history}
        balance={balance}
        profiles={cards.map(({ source, ...card }) => (
          <TokenProfileCard key={source} {...card} />
        ))}
      />
      <QuotaTokenCharts days={period} profiles={profiles} />
      <TokenTable rows={rows} prices={prices ?? []} profiles={profiles} manualRate={manualRate} />
    </section>
  )
}
