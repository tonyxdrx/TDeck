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

const defaultImpact: GraphifyImpact = { files: 3, tests: 2 }

const impactFor = (files: readonly string[]): GraphifyImpact =>
  files.length === 0 ? defaultImpact : { files: files.length * 2, tests: files.length }

export const createDemoGraphify = (): GraphifyClient => {
  const state = createStore<GraphifyState>({ status: "unconfigured" })

  return {
    state,
    graphUrl: "http://127.0.0.1:7420/graph",
    stats: async () => {
      state.update(() => ({ status: "connected", stats: demoStats, impact: defaultImpact }))
      return demoStats
    },
    impact: async (files) => {
      const impact = impactFor(files)
      state.update((prev) => (prev.status === "connected" ? { ...prev, impact } : prev))
      return impact
    },
    reindex: async () => {
      state.update(() => ({
        status: "connected",
        stats: { ...demoStats, indexedAt: Date.now() },
        impact: defaultImpact,
      }))
    },
  }
}

// The debug panel's group for switching the Graphify right-panel section between
// unconfigured, connected, and error states.
export const graphifyGroups = (client: GraphifyClient): readonly DemoActionGroup[] => [
  {
    section: "App",
    title: "Graphify",
    actions: [
      {
        label: "Connected",
        hint: "Graphify card shows ● connecté, mini-graph, stats and impact",
        run: () => {
          void client.stats()
        },
      },
      {
        label: "Disconnected",
        hint: "Graphify card shows Graphify non connecté",
        run: () => {
          if ("update" in client.state && typeof client.state.update === "function") {
            ;(client.state as ReturnType<typeof createStore<GraphifyState>>).update(() => ({
              status: "unconfigured",
            }))
          }
        },
      },
      {
        label: "Error",
        hint: "Graphify card shows ● erreur and the error message",
        run: () => {
          if ("update" in client.state && typeof client.state.update === "function") {
            ;(client.state as ReturnType<typeof createStore<GraphifyState>>).update(() => ({
              status: "error",
              message: "Serveur Graphify injoignable",
            }))
          }
        },
      },
    ],
  },
]
