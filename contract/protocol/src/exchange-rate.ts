export type ExchangeRate = {
  readonly usdPerEuro: number
  readonly date: string
  readonly source?: "manual"
}

export const parseExchangeRate = (value: unknown): ExchangeRate | undefined => {
  if (typeof value !== "object" || value === null) return undefined
  const { usdPerEuro, date, source } = value as Partial<ExchangeRate>
  if (typeof usdPerEuro !== "number" || !Number.isFinite(usdPerEuro) || usdPerEuro <= 0)
    return undefined
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return undefined
  const time = Date.parse(date)
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== date) return undefined
  return { usdPerEuro, date, ...(source === "manual" && { source }) }
}
