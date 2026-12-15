import {
  convertTokenCost,
  measuredTokenCost,
  type TokenCost,
} from "@novadeck/core/agents/token-costs"
import {
  hourlyTokenEstimate,
  priceCurrency,
  profileChannel,
} from "@novadeck/core/agents/token-prices"
import {
  effectiveTokenPrice,
  tokenPriceAssumptions,
  tokenPriceNote,
} from "@novadeck/core/agents/token-pricing"
import type { AiProfile } from "@novadeck/core/desktop/ai-profiles"
import type { ExchangeRate } from "@novadeck/core/desktop/exchange-rate"
import { tokenDay } from "@novadeck/core/tokens"

import { useNow } from "../shell/useNow"
import { useUiState } from "./controller/context"
import { useAutomaticExchangeRate, useTokenHistory } from "./QuotaUsageProvider"

export type PricedProfile = Pick<AiProfile, "id" | "provider" | "model" | "subscription">

const money = {
  USD: new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "USD",
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: 4,
  }),
  EUR: new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 4,
  }),
}
export const formatCost = ({ amount, currency }: TokenCost): string =>
  money[currency].format(amount)
export const rateTitle = (rate: ExchangeRate | undefined, manual: boolean): string =>
  rate
    ? `${manual || rate.source === "manual" ? "Saisi à la main" : "BCE"} · ${rate.date} · 1 € = ${rate.usdPerEuro} $`
    : "Aucun taux de change disponible"

export const useProfileTokenCost = (
  profile: PricedProfile,
): { readonly text: string; readonly title: string | undefined } => {
  const prices = useUiState((state) => state.preferences.tokenPrices)
  const manual = useUiState((state) => state.preferences.manualExchangeRate)
  const exchangeRate = useAutomaticExchangeRate()
  const rate = manual ?? exchangeRate
  const now = useNow(1000)
  const today = tokenDay(now)
  const buckets = useTokenHistory().filter(
    (bucket) =>
      bucket.source === `profile/${profile.id}` && (bucket.lastSample ?? bucket.at) >= today,
  )
  const measured = measuredTokenCost(buckets, prices ?? [], rate, now)
  const rateTip = rateTitle(rate, Boolean(manual))
  if (measured) {
    const hourly =
      measured.perHour === undefined
        ? ""
        : ` · ${formatCost({ ...measured, amount: measured.perHour })}/h`
    return {
      text: `${formatCost(measured)} · mesuré aujourd’hui${hourly}${profile.subscription ? " · équivalent API" : ""}`,
      title: [rateTip, measured.minimum && "Au minimum : durée de cache inconnue."]
        .filter(Boolean)
        .join("\n"),
    }
  }
  const channel = profileChannel(profile.provider)
  const price =
    channel && buckets.length === 0
      ? effectiveTokenPrice({ model: profile.model, channel }, prices ?? [])
      : undefined
  if (!price) return { text: "—", title: undefined }
  const estimate = (level: "bas" | "moyen" | "eleve"): string => {
    const amount = hourlyTokenEstimate(price, level, now)
    return amount === undefined
      ? "—"
      : `≈ ${formatCost(convertTokenCost({ amount, currency: priceCurrency(price) }, rate))}/h`
  }
  const average = estimate("moyen")
  const title = [
    `Bas : ${estimate("bas")} · ${tokenPriceAssumptions.bas}`,
    `Moyen : ${average} · ${tokenPriceAssumptions.moyen}`,
    `Élevé : ${estimate("eleve")} · ${tokenPriceAssumptions.eleve}`,
    tokenPriceAssumptions.hypotheses,
    tokenPriceNote(price),
    rateTip,
  ]
    .filter(Boolean)
    .join("\n")
  return {
    text:
      average === "—"
        ? average
        : `${average} · estimation${profile.subscription ? " · équivalent API" : ""}`,
    title,
  }
}

export const ProfileTokenCost = ({
  profile,
}: {
  readonly profile: PricedProfile
}): React.JSX.Element => {
  const { text, title } = useProfileTokenCost(profile)
  return (
    <small className="settings-description text-caption" title={title}>
      {text}
    </small>
  )
}
