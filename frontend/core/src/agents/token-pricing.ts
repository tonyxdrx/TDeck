import { tokenPriceCatalog as catalog } from "./token-price-catalog"
import { priceKey, type TokenPrice } from "./token-prices"

export const tokenPriceDate = catalog.date
export const tokenPriceAssumptions = catalog.profils_usage

export const defaultTokenPrices = catalog.lignes.map((row) => ({
  price: {
    model: row.modele,
    channel: row.canal === "Ollama" ? "ollama" : "direct",
    currency: "USD",
    input: row.entree,
    output: row.sortie,
    cacheRead: row.cache_lu,
    cacheWrite: row.cache_ecrit,
    ...(row.fournisseur === "Anthropic" && { cacheWrite1h: row.entree * 2 }),
  } satisfies TokenPrice,
  source: row.source,
  note: row.note,
  secondary: row.fiabilite.startsWith("secondaire"),
  expectedHourly: row.cout_heure_usd,
}))

const defaultsByKey = new Map(defaultTokenPrices.map((row) => [priceKey(row.price), row]))
export const defaultPriceInfo = (price: TokenPrice) => defaultsByKey.get(priceKey(price))

export const tokenPriceNote = (price: TokenPrice): string | undefined => {
  const info = defaultPriceInfo(price)
  if (!info?.note) return undefined
  const longContext =
    price.model === "claude-haiku-5-5" ||
    price.model === "gemini-3.1-pro-preview" ||
    price.model.startsWith("gpt-6")
  return longContext
    ? `${info.note}\nLe palier de contexte long est exclu des calculs par session.`
    : info.note
}

export const effectiveTokenPrice = (
  identity: Pick<TokenPrice, "model" | "channel">,
  overrides: readonly TokenPrice[],
): TokenPrice | undefined => {
  const key = priceKey(identity)
  return overrides.find((price) => priceKey(price) === key) ?? defaultsByKey.get(key)?.price
}
