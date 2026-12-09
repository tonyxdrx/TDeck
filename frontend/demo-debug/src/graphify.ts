import type {
  GraphifyClient,
  GraphifyImpact,
  GraphifyState,
  GraphifyStats,
} from "@novadeck/core/graphify/client"
import { createStore } from "@novadeck/core/store"

import type { DemoActionGroup } from "./types"

const demoStats: GraphifyStats = {
  repo: "tonyxdrx/TDeck",
  nodes: 28509,
  edges: 83300,
  indexedAt: Date.now(),
}

const impactFor = (files: readonly string[]): GraphifyImpact => ({
  files: files.length * 2,
  tests: files.length,
})

const setState = (client: GraphifyClient, next: GraphifyState): void => {
  if ("update" in client.state && typeof client.state.update === "function") {
    ;(client.state as ReturnType<typeof createStore<GraphifyState>>).update(() => next)
  }
}

export const createDemoGraphify = (): GraphifyClient & { failReindex: (fail: boolean) => void } => {
  const state = createStore<GraphifyState>({ status: "unconfigured" })
  let reindexFails = false

  return {
    state,
    graphUrl: "http://127.0.0.1:7420/graph",
    stats: async () => {
      state.update(() => ({ status: "connected", stats: demoStats, impact: null }))
      return demoStats
    },
    impact: async (files) => {
      const impact = impactFor(files)
      state.update((prev) =>
        prev.status === "connected"
          ? { ...prev, impact: files.length === 0 ? null : impact }
          : prev,
      )
      return impact
    },
    failReindex: (fail) => {
      reindexFails = fail
    },
    reindex: async () => {
      if (reindexFails) throw new Error("Réindexation refusée par le serveur Graphify")
      state.update((prev) => ({
        status: "connected",
        stats: { ...demoStats, indexedAt: Date.now() },
        impact: prev.status === "connected" ? prev.impact : null,
      }))
    },
  }
}

// The debug panel's group for switching the Graphify right-panel section between
// unconfigured, connecting, connected, and error states.
export const graphifyGroups = (
  client: ReturnType<typeof createDemoGraphify>,
): readonly DemoActionGroup[] => [
  {
    section: "App",
    title: "Graphify",
    actions: [
      {
        label: "Connected",
        hint: "Graphify card shows ● connecté, mini-graph, stats and impact",
        run: () => {
          client.failReindex(false)
          void client.stats()
        },
      },
      {
        label: "Connecting",
        hint: "Graphify card shows ● connexion… and connecting message",
        run: () => {
          setState(client, { status: "connecting" })
        },
      },
      {
        label: "Disconnected",
        hint: "Graphify card shows Graphify non connecté",
        run: () => {
          setState(client, { status: "unconfigured" })
        },
      },
      {
        label: "Error",
        hint: "Graphify card shows ● erreur and the error message",
        run: () => {
          setState(client, {
            status: "error",
            message: "Serveur Graphify injoignable",
          })
        },
      },
      {
        label: "Reindex fails",
        hint: "Connected; the next Réindexer is refused and its error shows in the card",
        run: () => {
          client.failReindex(true)
          void client.stats()
        },
      },
    ],
  },
]
