import {
  unconfiguredGraphifyClient,
  type GraphifyClient,
  type GraphifyImpact,
} from "@novadeck/core/graphify/client"
import { useEffect, useId, useState, useSyncExternalStore } from "react"

export type GraphifySectionProps = {
  readonly client?: GraphifyClient
  readonly changedFiles?: readonly string[]
  readonly onOpenGraph?: (url: string) => void
}

const countFormat = new Intl.NumberFormat("fr-FR")

const impactSummary = (impact: GraphifyImpact): string => {
  const files = impact.files === 1 ? "1 fichier" : `${countFormat.format(impact.files)} fichiers`
  const tests = impact.tests === 1 ? "1 test lié" : `${countFormat.format(impact.tests)} tests liés`
  return `${files}, ${tests}`
}

const statusLabel = {
  connected: "connecté",
  connecting: "connexion…",
  error: "erreur",
} as const

const MiniGraph = (): React.JSX.Element => (
  <svg className="graphify-graph" viewBox="0 0 240 68" aria-hidden="true">
    <g className="flow">
      <line className="graphify-edge" x1="120" y1="34" x2="42" y2="20" />
      <line className="graphify-edge" x1="120" y1="34" x2="72" y2="54" />
      <line className="graphify-edge" x1="120" y1="34" x2="170" y2="16" />
      <line className="graphify-edge" x1="120" y1="34" x2="202" y2="46" />
      <line className="graphify-edge" x1="120" y1="34" x2="156" y2="56" />
      <line className="graphify-edge" x1="42" y1="20" x2="72" y2="54" />
      <line className="graphify-edge" x1="170" y1="16" x2="202" y2="46" />
    </g>
    <circle className="graphify-node" data-node="hub" cx="120" cy="34" r="5" />
    <circle className="graphify-node" data-node="a" cx="42" cy="20" r="3.5" />
    <circle className="graphify-node" data-node="b" cx="72" cy="54" r="3" />
    <circle className="graphify-node" data-node="c" cx="170" cy="16" r="3.5" />
    <circle className="graphify-node" data-node="d" cx="202" cy="46" r="3" />
    <circle className="graphify-node" data-node="e" cx="156" cy="56" r="2.5" />
  </svg>
)

export const GraphifySection = ({
  client = unconfiguredGraphifyClient,
  changedFiles,
  onOpenGraph,
}: GraphifySectionProps): React.JSX.Element => {
  const headingId = useId()
  const state = useSyncExternalStore(client.state.subscribe, client.state.getSnapshot)
  const [liveImpact, setLiveImpact] = useState<GraphifyImpact | null>(null)
  const [reindexing, setReindexing] = useState(false)
  const [reindexError, setReindexError] = useState<string | null>(null)
  const [token, setToken] = useState("")
  const [tokenPresent, setTokenPresent] = useState(false)
  const [editingToken, setEditingToken] = useState(false)
  const [tokenError, setTokenError] = useState<string | null>(null)
  const [address, setAddress] = useState(() => {
    try {
      return localStorage.getItem("novadeck.graphify.address") ?? ""
    } catch {
      return ""
    }
  })

  const connect = (): void => {
    if (!client.connect) return
    try {
      const url = new URL(address)
      if (url.username || url.password || url.search || url.hash) throw new Error()
    } catch {
      setTokenError("Adresse invalide.")
      return
    }
    try {
      localStorage.setItem("novadeck.graphify.address", address.trim())
    } catch {
      /* storage unavailable */
    }
    // A token typed but not yet saved is saved first, so connecting never drops it unsaid.
    if (token && client.saveToken)
      void saveToken().then((ok) => (ok ? client.connect?.(address.trim()) : undefined))
    else void client.connect(address.trim())
  }

  const saveToken = async (): Promise<boolean> => {
    const entered = token
    setToken("")
    const result = await client.saveToken!(address.trim(), entered).catch(() => ({
      ok: false,
      message: undefined,
    }))
    if (result.ok) {
      setTokenPresent(true)
      setEditingToken(false)
      setTokenError(null)
    } else setTokenError(result.message ?? "Impossible d'enregistrer le jeton.")
    return result.ok
  }

  useEffect(() => {
    let active = true
    if (client.tokenPresent)
      void client.tokenPresent(address.trim()).then(
        (present) => {
          if (active) setTokenPresent(present)
        },
        () => {
          if (active) setTokenPresent(false)
        },
      )
    return () => {
      active = false
    }
  }, [address, client])

  useEffect(() => {
    if (state.status !== "connected" || changedFiles === undefined || changedFiles.length === 0) {
      return
    }
    let cancelled = false
    void client.impact(changedFiles).then(
      (next) => {
        if (!cancelled) setLiveImpact(next)
      },
      () => {
        if (!cancelled) setLiveImpact(null)
      },
    )
    return () => {
      cancelled = true
    }
  }, [client, state.status, changedFiles])

  const handleOpenGraph = (): void => {
    if (client.graphUrl === null) return
    if (onOpenGraph) {
      onOpenGraph(client.graphUrl)
      return
    }
    window.open(client.graphUrl, "_blank", "noopener,noreferrer")
  }

  const handleReindex = (): void => {
    if (!client.reindex || reindexing) return
    setReindexing(true)
    setReindexError(null)
    void client
      .reindex()
      .then(
        () => {
          setReindexError(null)
        },
        (error: unknown) => {
          const message =
            error instanceof Error && error.message
              ? error.message
              : typeof error === "string" && error
                ? error
                : "Échec de la réindexation"
          setReindexError(message)
        },
      )
      .finally(() => {
        setReindexing(false)
      })
  }

  const hasNoChangedFiles = changedFiles !== undefined && changedFiles.length === 0
  const impact =
    state.status === "connected" && !hasNoChangedFiles ? (liveImpact ?? state.impact) : null

  return (
    <section className="right-panel-card graphify-section" aria-labelledby={headingId}>
      <header>
        <h2 id={headingId}>Graphify</h2>
        {state.status !== "unconfigured" && (
          <span className="graphify-status" data-status={state.status}>
            <span
              className={state.status === "connected" ? "graphify-dot is-live" : "graphify-dot"}
              aria-hidden="true"
            />
            {statusLabel[state.status]}
          </span>
        )}
      </header>

      {client.connect && (
        <form
          className="graphify-form"
          onSubmit={(event) => {
            event.preventDefault()
            connect()
          }}
        >
          <label htmlFor={`${headingId}-address`}>Adresse du serveur Graphify</label>
          <input
            id={`${headingId}-address`}
            type="url"
            value={address}
            onChange={(event) => {
              setAddress(event.target.value)
              setToken("")
              setEditingToken(false)
              setTokenPresent(false)
              setTokenError(null)
            }}
            placeholder="https://…"
          />
          {client.saveToken && client.clearToken && (
            <div className="graphify-token">
              {tokenPresent && !editingToken ? (
                <>
                  <span>Jeton enregistré</span>{" "}
                  <button
                    type="button"
                    className="graphify-btn"
                    onClick={() => setEditingToken(true)}
                  >
                    Remplacer
                  </button>{" "}
                  <button
                    type="button"
                    className="graphify-btn"
                    onClick={() => {
                      void client.clearToken!().then(
                        () => {
                          setTokenPresent(false)
                          setToken("")
                          setTokenError(null)
                        },
                        () => setTokenError("Impossible d'effacer le jeton."),
                      )
                    }}
                  >
                    Effacer
                  </button>
                </>
              ) : (
                <>
                  <label htmlFor={`${headingId}-token`}>Jeton</label>
                  <input
                    id={`${headingId}-token`}
                    type="password"
                    autoComplete="off"
                    placeholder="Colle ton jeton ici"
                    value={token}
                    onChange={(event) => setToken(event.target.value)}
                  />
                  <button
                    type="button"
                    className="graphify-btn"
                    disabled={!token || !address.trim()}
                    onClick={() => void saveToken()}
                  >
                    Enregistrer le jeton
                  </button>
                </>
              )}
              {tokenError && <p className="graphify-error">{tokenError}</p>}
            </div>
          )}
          <button
            type="submit"
            className="graphify-btn"
            disabled={!address.trim() || state.status === "connecting"}
          >
            Connecter
          </button>
        </form>
      )}

      {state.status === "unconfigured" && <p className="graphify-empty">Graphify non connecté</p>}

      {state.status === "connecting" && (
        <p className="graphify-empty">Connexion au serveur Graphify…</p>
      )}

      {state.status === "error" && (
        <>
          <p className="graphify-error">{reindexError ?? state.message}</p>
          {client.reindex && (
            <div className="graphify-actions">
              <button
                type="button"
                className="graphify-btn"
                disabled={reindexing}
                onClick={handleReindex}
              >
                {reindexing ? "Réindexation…" : "Réindexer"}
              </button>
            </div>
          )}
        </>
      )}

      {state.status === "connected" && (
        <>
          <MiniGraph />
          <p className="graphify-stats">
            {state.stats.repo} · {countFormat.format(state.stats.nodes)} nœuds ·{" "}
            {countFormat.format(state.stats.edges)} liens
          </p>
          {impact !== null && (
            <p className="graphify-impact">
              Impact des changements en cours : <strong>{impactSummary(impact)}</strong>
            </p>
          )}
          {reindexError !== null && <p className="graphify-error">{reindexError}</p>}
          <div className="graphify-actions">
            <button
              type="button"
              className="graphify-btn graphify-btn-primary"
              disabled={client.graphUrl === null}
              onClick={handleOpenGraph}
            >
              Ouvrir le graphe
            </button>
            {client.reindex && (
              <button
                type="button"
                className="graphify-btn"
                disabled={reindexing}
                onClick={handleReindex}
              >
                {reindexing ? "Réindexation…" : "Réindexer"}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  )
}
