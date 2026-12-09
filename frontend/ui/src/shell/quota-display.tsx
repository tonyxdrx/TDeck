import type { AgentAccount, UsageWindow } from "@novadeck/core/agents/account-usage"
import { day, hour, minute, second } from "@novadeck/core/units"
import type { CSSProperties } from "react"

import { useNow } from "./useNow"

export const percentUsed = ({ used }: UsageWindow): number => Math.round(100 * used)

export const quotaStyle = (window: UsageWindow): CSSProperties =>
  ({
    "--quota-fill":
      window.used >= 0.8
        ? "var(--quota-danger)"
        : window.used >= 0.6
          ? "var(--quota-warn)"
          : "var(--quota-ok)",
    "--quota-used": `${100 * window.used}%`,
  }) as CSSProperties

export const windowLabel = ({ label }: UsageWindow): string =>
  label.replace(
    /^([0-9]+)([hdm])(?= |$)/,
    (_, amount: string, unit: string) =>
      `${amount} ${unit === "d" ? "j" : unit === "m" ? "min" : unit}`,
  )

export const busiestWindows = (accounts: readonly AgentAccount[]) =>
  accounts
    .map(({ name, program, busiest }) => ({ name, program, window: busiest }))
    .toSorted((a, b) => b.window.used - a.window.used)

export const formatCountdown = (remaining: number): string => {
  const left = Math.max(0, remaining)
  const minutes = Math.floor(left / minute) % 60
  const hours = Math.floor(left / hour)
  if (left > day) return `${Math.floor(left / day)} j ${hours % 24} h ${minutes} min`
  const seconds = String(Math.floor(left / second) % 60).padStart(2, "0")
  return `${hours} h ${minutes} min ${seconds} s`
}

export const QuotaCountdown = ({
  at,
  prefix = "dans ",
}: {
  at: number
  prefix?: string
}): React.JSX.Element => {
  const now = useNow(1000)
  return (
    <time className="quota-countdown" dateTime={new Date(at).toISOString()}>
      <span aria-hidden="true">⟳ </span>
      {prefix}
      {formatCountdown(at - now)}
    </time>
  )
}
