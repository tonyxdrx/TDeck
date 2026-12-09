import {
  movedOrder,
  runningSeats,
  sameSeats,
  type AgentAccount,
} from "@novadeck/core/agents/account-usage"
import { second } from "@novadeck/core/units"
import { createContext, useContext, useMemo, useState, type ReactNode } from "react"

import { readSubscriptionOrder, writeSubscriptionOrder } from "../shell/shell-storage"
import { useNow } from "../shell/useNow"
import { useWorkspaceServices, useWorkspaceState } from "./controller/context"
import { useAccounts } from "./controller/footer-accounts"
import { recordQuotaUsage, type QuotaHistory } from "./quota-history"

const noHistory: QuotaHistory = new Map()
const QuotaHistoryContext = createContext<QuotaHistory>(noHistory)

const QuotaUsage = createContext<{
  accounts: readonly AgentAccount[]
  move: (from: number, to: number) => void
}>({ accounts: [], move: () => {} })

export const useQuotaUsage = () => useContext(QuotaUsage)
export const useQuotaHistory = (): QuotaHistory => useContext(QuotaHistoryContext)

export const QuotaUsageProvider = ({ children }: { children: ReactNode }): React.JSX.Element => {
  const { backend } = useWorkspaceServices()
  const seats = useWorkspaceState(runningSeats, sameSeats)
  const [order, setOrder] = useState(readSubscriptionOrder)
  const now = useNow(1000)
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
      <QuotaHistoryContext value={sample.history}>{children}</QuotaHistoryContext>
    </QuotaUsage>
  )
}
