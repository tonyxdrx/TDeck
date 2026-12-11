import { readFile, rename, writeFile } from "node:fs/promises"

import { parseExchangeRate, type ExchangeRate } from "@novadeck/protocol/exchange-rate"

const endpoint = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml"
const maximumBytes = 32_768
type RateFetch = (url: string, init: RequestInit) => Promise<Response>
const dayAt = (time: number): string => new Date(time).toISOString().slice(0, 10)

export const ecbRateFromXml = (xml: string): ExchangeRate | undefined => {
  const dates = [...xml.matchAll(/<Cube\s+time=['"](\d{4}-\d{2}-\d{2})['"]\s*>/g)]
  const rates = [
    ...xml.matchAll(/<Cube\s+currency=['"]USD['"]\s+rate=['"](\d+(?:\.\d+)?)['"]\s*\/>/g),
  ]
  if (dates.length !== 1 || rates.length !== 1) return undefined
  return parseExchangeRate({ date: dates[0]![1], usdPerEuro: Number(rates[0]![1]) })
}

const readRate = async (fetch: RateFetch): Promise<ExchangeRate | undefined> => {
  const response = await fetch(endpoint, { signal: AbortSignal.timeout(5_000), redirect: "error" })
  if (!response.ok || !response.body) return undefined
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let xml = ""
  let bytes = 0
  for (;;) {
    // One consumer must read the chunks in order and stop as soon as the limit is reached.
    // oxlint-disable-next-line no-await-in-loop
    const chunk = await reader.read()
    if (chunk.done) return ecbRateFromXml(xml + decoder.decode())
    bytes += chunk.value.byteLength
    if (bytes > maximumBytes) {
      void reader.cancel().catch(() => undefined)
      return undefined
    }
    xml += decoder.decode(chunk.value, { stream: true })
  }
}

type RateCache = { readonly checked?: string; readonly rate?: ExchangeRate }

const readCache = async (file: string): Promise<RateCache> => {
  try {
    const value = JSON.parse(await readFile(file, "utf8")) as Partial<RateCache> | null
    const rate = parseExchangeRate(value?.rate)
    return {
      ...(typeof value?.checked === "string" && { checked: value.checked }),
      ...(rate && { rate }),
    }
  } catch {
    return {}
  }
}

export const keepExchangeRate = (file: string, fetch: RateFetch, now = Date.now) => {
  let pending:
    | { readonly day: string; readonly rate: Promise<ExchangeRate | undefined> }
    | undefined
  const check = async (
    day: string,
    previous: ExchangeRate | undefined,
  ): Promise<ExchangeRate | undefined> => {
    const cache = await readCache(file)
    if (cache.checked === day) return cache.rate
    const fresh = await readRate(fetch).catch(() => undefined)
    const held = cache.rate ?? previous
    const rate = fresh && fresh.date <= day && (!held || held.date <= fresh.date) ? fresh : held
    try {
      await writeFile(`${file}.tmp`, JSON.stringify({ checked: day, rate }), "utf8")
      await rename(`${file}.tmp`, file)
    } catch {
      // The current process still caches the result if the data folder cannot be written.
    }
    return rate
  }
  return (): Promise<ExchangeRate | undefined> => {
    const day = dayAt(now())
    if (pending?.day === day) return pending.rate
    const before = pending?.rate ?? Promise.resolve(undefined)
    const rate = before.then((previous) => check(day, previous))
    pending = { day, rate }
    return rate
  }
}
