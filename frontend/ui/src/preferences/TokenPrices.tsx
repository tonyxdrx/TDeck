import { tokenFields } from "@novadeck/core/agents/token-history"
import { tokenPricesOf, type TokenPrice } from "@novadeck/core/agents/token-prices"
import { useState } from "react"

const labels = {
  input: "Entrée",
  output: "Sortie",
  cacheRead: "Cache lu",
  cacheWrite: "Cache écrit",
}

export const TokenPrices = ({
  prices,
  onChange,
}: {
  prices: readonly TokenPrice[]
  onChange: (prices: readonly TokenPrice[]) => void
}): React.JSX.Element => {
  const [editing, setEditing] = useState<TokenPrice>()
  const [formKey, setFormKey] = useState(0)
  const [error, setError] = useState(false)
  const reset = (): void => {
    setEditing(undefined)
    setError(false)
    setFormKey((key) => key + 1)
  }
  return (
    <div className="token-prices">
      <p className="settings-description">Tarifs par modèle, en € par million de jetons.</p>
      {prices.length > 0 && (
        <ul className="token-price-list">
          {prices.map((price) => (
            <li key={price.model}>
              <span>{price.model}</span>
              <button
                className="button link"
                type="button"
                aria-label={`Modifier le tarif de ${price.model}`}
                onClick={() => {
                  setEditing(price)
                  setError(false)
                  setFormKey((key) => key + 1)
                }}
              >
                Modifier
              </button>
              <button
                className="button link"
                type="button"
                aria-label={`Supprimer le tarif de ${price.model}`}
                onClick={() => {
                  onChange(prices.filter(({ model }) => model !== price.model))
                  if (editing?.model === price.model) reset()
                }}
              >
                Supprimer
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        key={formKey}
        onSubmit={(event) => {
          event.preventDefault()
          const form = new FormData(event.currentTarget)
          const draft = Object.fromEntries(
            tokenFields.flatMap((field) =>
              form.get(field) === "" ? [] : [[field, Number(form.get(field))]],
            ),
          )
          const [price] = tokenPricesOf([{ ...draft, model: form.get("model") }])
          if (!price) {
            setError(true)
            return
          }
          onChange([
            ...prices.filter(
              (entry) => entry.model !== editing?.model && entry.model !== price.model,
            ),
            price,
          ])
          reset()
        }}
      >
        <label>
          Modèle
          <input name="model" defaultValue={editing?.model} required />
        </label>
        <div className="token-price-rates">
          {tokenFields.map((field) => (
            <label key={field}>
              {labels[field]}
              <input
                name={field}
                type="number"
                step="any"
                min={0}
                defaultValue={editing?.[field]}
              />
            </label>
          ))}
        </div>
        {error && <p role="alert">Renseignez le modèle et au moins un tarif.</p>}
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
    </div>
  )
}
