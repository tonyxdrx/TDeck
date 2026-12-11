import {
  priceChannel,
  priceCurrency,
  priceFields,
  priceKey,
  tokenPricesOf,
  type TokenPrice,
} from "@novadeck/core/agents/token-prices"
import {
  defaultPriceInfo,
  defaultTokenPrices,
  tokenPriceDate,
  tokenPriceNote,
} from "@novadeck/core/agents/token-pricing"
import { parseExchangeRate, type ExchangeRate } from "@novadeck/core/desktop/exchange-rate"
import { useEffect, useRef, useState } from "react"

const labels = {
  input: "Entrée",
  output: "Sortie",
  cacheRead: "Cache lu",
  cacheWrite: "Cache écrit",
  cacheWrite1h: "Cache écrit (1 h)",
}

export const TokenPrices = ({
  prices,
  automaticRate,
  manualRate,
  onRateChange,
  onChange,
}: {
  prices: readonly TokenPrice[]
  automaticRate: ExchangeRate | undefined
  manualRate: ExchangeRate | undefined
  onRateChange: (rate: ExchangeRate | undefined) => void
  onChange: (prices: readonly TokenPrice[]) => void
}): React.JSX.Element => {
  const [editing, setEditing] = useState<TokenPrice>()
  const [formKey, setFormKey] = useState(0)
  const [error, setError] = useState(false)
  const editor = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (editing) editor.current?.scrollIntoView?.({ block: "nearest" })
  }, [editing])
  const activeRate = manualRate ?? automaticRate
  const rows = new Map(
    defaultTokenPrices.map(({ price }) => [priceKey(price), price as TokenPrice]),
  )
  const overrides = new Set(prices.map(priceKey))
  for (const price of prices) rows.set(priceKey(price), price)
  const fieldRate = (
    price: TokenPrice,
    field: (typeof priceFields)[number],
  ): number | undefined => {
    const value = price[field]
    if (value == null) return undefined
    return priceCurrency(price) === "EUR" && activeRate ? value * activeRate.usdPerEuro : value
  }
  const reset = (): void => {
    setEditing(undefined)
    setError(false)
    setFormKey((key) => key + 1)
  }
  return (
    <div className="token-prices">
      <p className="settings-description">
        Tarifs en USD par million de jetons, relevés le{" "}
        <time dateTime={tokenPriceDate}>10/12/2026</time>.
      </p>
      <form
        key={manualRate?.usdPerEuro ?? "automatic"}
        onSubmit={(event) => {
          event.preventDefault()
          const form = new FormData(event.currentTarget)
          const next = parseExchangeRate({
            usdPerEuro: Number(form.get("usdPerEuro")),
            date: new Date().toISOString().slice(0, 10),
          })
          if (next) onRateChange(next)
        }}
      >
        <p className="settings-description" title={activeRate?.date}>
          {activeRate
            ? `${manualRate || activeRate.source === "manual" ? "Taux manuel" : "BCE"} du ${activeRate.date} · 1 € = ${activeRate.usdPerEuro} $`
            : "Aucun taux disponible · coûts affichés en USD"}
        </p>
        <label>
          Dollars pour 1 euro
          <input
            name="usdPerEuro"
            type="number"
            step="any"
            min="0.000001"
            required
            defaultValue={manualRate?.usdPerEuro}
          />
        </label>
        <div className="token-price-actions">
          <button type="submit" className="button">
            Appliquer le taux manuel
          </button>
          {manualRate && (
            <button type="button" className="button link" onClick={() => onRateChange(undefined)}>
              Revenir au taux automatique
            </button>
          )}
        </div>
      </form>
      <form
        key={formKey}
        ref={editor}
        onSubmit={(event) => {
          event.preventDefault()
          const form = new FormData(event.currentTarget)
          const draft = Object.fromEntries(
            priceFields.flatMap((field) =>
              form.get(field) === "" ? [] : [[field, Number(form.get(field))]],
            ),
          )
          const [price] = tokenPricesOf([
            {
              ...(editing?.cacheWrite === null && { cacheWrite: null }),
              ...draft,
              model: form.get("model"),
              channel: form.get("channel"),
              currency: editing && !activeRate ? priceCurrency(editing) : "USD",
            },
          ])
          if (!price) {
            setError(true)
            return
          }
          onChange([
            ...prices.filter(
              (entry) =>
                (!editing || priceKey(entry) !== priceKey(editing)) &&
                priceKey(entry) !== priceKey(price),
            ),
            price,
          ])
          reset()
        }}
      >
        <label>
          Modèle
          <input name="model" defaultValue={editing?.model} readOnly={Boolean(editing)} required />
        </label>
        <label>
          Canal
          {editing ? (
            <input type="hidden" name="channel" value={priceChannel(editing)} />
          ) : (
            <select name="channel" defaultValue="direct">
              <option value="direct">API directe</option>
              <option value="ollama">Ollama</option>
            </select>
          )}
          {editing && <span>{priceChannel(editing) === "ollama" ? "Ollama" : "API directe"}</span>}
        </label>
        {editing && !activeRate && priceCurrency(editing) === "EUR" && (
          <p className="settings-description">Tarif historique en EUR, conservé dans sa devise.</p>
        )}
        <div className="token-price-rates">
          {priceFields.map((field) => (
            <label key={field}>
              {field === "cacheWrite" && editing?.cacheWrite1h !== undefined
                ? "Cache écrit (5 min)"
                : labels[field]}
              <input
                name={field}
                type="number"
                step="any"
                min={0}
                defaultValue={editing ? fieldRate(editing, field) : undefined}
              />
            </label>
          ))}
        </div>
        {error && <p role="alert">Renseigne le modèle et au moins un tarif.</p>}
        <div className="token-price-actions">
          <button className="button" type="submit">
            {editing ? "Enregistrer" : "Ajouter le tarif"}
          </button>
          {editing && (
            <button className="button link" type="button" onClick={reset}>
              Annuler
            </button>
          )}
        </div>
      </form>
      <details open={editing ? true : undefined}>
        <summary>Tarifs par modèle</summary>
        <ul className="token-price-list">
          {[...rows].map(([key, price]) => {
            const info = defaultPriceInfo(price)
            const channel = priceChannel(price) === "ollama" ? "Ollama" : "API directe"
            const label = `${price.model} · ${channel}`
            return (
              <li key={key}>
                <span title={tokenPriceNote(price)}>
                  {label}
                  {info?.secondary && (
                    <small className="settings-description"> · Source secondaire</small>
                  )}
                </span>
                {info && (
                  <span className="settings-description" title={info.source}>
                    {new URL(info.source).hostname}
                  </span>
                )}
                <button
                  className="button link"
                  type="button"
                  aria-label={`Modifier le tarif de ${label}`}
                  onClick={() => {
                    setEditing(price)
                    setError(false)
                    setFormKey((value) => value + 1)
                  }}
                >
                  Modifier
                </button>
                {overrides.has(key) && (
                  <button
                    className="button link"
                    type="button"
                    aria-label={`${info ? "Rétablir" : "Supprimer"} le tarif de ${label}`}
                    onClick={() => {
                      onChange(prices.filter((entry) => priceKey(entry) !== key))
                      if (editing && priceKey(editing) === key) reset()
                    }}
                  >
                    {info ? "Rétablir" : "Supprimer"}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      </details>
    </div>
  )
}
