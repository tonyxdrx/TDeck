import {
  movedOrder,
  runningSeats,
  sameSeats,
  type AgentAccount,
} from "@novadeck/core/agents/account-usage"
import type { TokenBucket } from "@novadeck/core/agents/token-history"
import { migrateLegacyTokenPrices, priceCurrency } from "@novadeck/core/agents/token-prices"
import type { ExchangeRate } from "@novadeck/core/desktop/exchange-rate"
import { createStore } from "@novadeck/core/store"
import { second } from "@novadeck/core/units"
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react"

import { readSubscriptionOrder, writeSubscriptionOrder } from "../shell/shell-storage"
import { useNow } from "../shell/useNow"
import { useUiState, useWorkspaceServices, useWorkspaceState } from "./controller/context"
import { useAccounts } from "./controller/footer-accounts"
import { recordQuotaUsage, type QuotaHistory } from "./quota-history"
import { createTokenHistory } from "./token-history-store"
import { noTokenSamples, watchTokenSamples, type TokenSamples } from "./token-samples"

const noHistory: QuotaHistory = new Map()
const QuotaHistoryContext = createContext<QuotaHistory>(noHistory)
const TokenHistoryContext = createContext(createStore<readonly TokenBucket[]>([]))
const TokenSamplesContext = createContext(createStore<TokenSamples>(noTokenSamples))
const AutomaticRateContext = createContext<ExchangeRate | undefined>(undefined)

const QuotaUsage = createContext<{
  accounts: readonly AgentAccount[]
  move: (from: number, to: number) => void
}>({ accounts: [], move: () => {} })

export const useQuotaUsage = () => useContext(QuotaUsage)
export const useQuotaHistory = (): QuotaHistory => useContext(QuotaHistoryContext)
export const useAutomaticExchangeRate = (): ExchangeRate | undefined =>
  useContext(AutomaticRateContext)
export const useTokenHistory = (): readonly TokenBucket[] => {
  const { getSnapshot, subscribe } = useContext(TokenHistoryContext)
  return useSyncExternalStore(subscribe, getSnapshot)
}

export const useTokenSamples = (): TokenSamples => {
  const { getSnapshot, subscribe } = useContext(TokenSamplesContext)
  return useSyncExternalStore(subscribe, getSnapshot)
}

export const QuotaUsageProvider = ({ children }: { children: ReactNode }): React.JSX.Element => {
  const { backend, commands, workspace, ui } = useWorkspaceServices()
  const [tokens] = useState(() => createTokenHistory(Boolean(backend.demo)))
  useEffect(
    () => tokens.start(backend.telemetry, workspace, () => ui.getSnapshot().aiProfiles),
    [backend, tokens, ui, workspace],
  )
  const [samples] = useState(() => createStore<TokenSamples>(noTokenSamples))
  useEffect(() => watchTokenSamples(backend.telemetry, samples), [backend, samples])
  const seats = useWorkspaceState(runningSeats, sameSeats)
  const [order, setOrder] = useState(readSubscriptionOrder)
  const now = useNow(1000)
  const [exchangeRate, setExchangeRate] = useState<ExchangeRate>()
  const rateDay = new Date(now).toISOString().slice(0, 10)
  useEffect(() => {
    let active = true
    void backend.exchangeRate?.().then(
      (rate) => {
        if (active && rate && rate.date <= rateDay) setExchangeRate(rate)
      },
      () => undefined,
    )
    return () => {
      active = false
    }
  }, [backend, rateDay])
  const manual = useUiState((state) => state.preferences.manualExchangeRate)
  const activeRate = manual ?? exchangeRate
  useEffect(() => {
    if (!activeRate || backend.demo) return
    const preferences = ui.getSnapshot().preferences
    const prices = preferences.tokenPrices
    if (prices?.some((price) => priceCurrency(price) === "EUR"))
      commands.updatePreferences({
        ...preferences,
        tokenPrices: migrateLegacyTokenPrices(prices, activeRate.usdPerEuro),
      })
  }, [activeRate, backend.demo, commands, ui])
  const accounts = useAccounts(backend.telemetry, seats, now, order)
  const sampleEvery = 30 * second
  const sampleAt = Math.floor(now / sampleEvery) * sampleEvery
  const [sample, setSample] = useState(() => ({
    accounts,
    at: sampleAt,
    history: recordQuotaUsage(noHistory, accounts, sampleAt),
  }))
  if (sample.at !== sampleAt || sample.accounts !== accounts) {
    setSample({
      accounts,
      at: sampleAt,
      history: accounts.length ? recordQuotaUsage(sample.history, accounts, sampleAt) : noHistory,
    })
  }
  const value = useMemo(
    () => ({
      accounts,
      move(from: number, to: number): void {
        const next = movedOrder(accounts, order, from, to)
        setOrder(next)
        writeSubscriptionOrder(next)
      },
    }),
    [accounts, order],
  )

  return (
    <QuotaUsage value={value}>
      <QuotaHistoryContext value={sample.history}>
        <TokenHistoryContext value={tokens.store}>
          <TokenSamplesContext value={samples}>
            <AutomaticRateContext value={exchangeRate}>{children}</AutomaticRateContext>
          </TokenSamplesContext>
        </TokenHistoryContext>
      </QuotaHistoryContext>
    </QuotaUsage>
  )
}
