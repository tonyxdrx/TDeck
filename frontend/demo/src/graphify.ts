import type {
  GraphifyClient,
  GraphifyImpact,
  GraphifyState,
  GraphifyStats,
} from "@novadeck/core/graphify/client"
import { createStore } from "@novadeck/core/store"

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

type DemoGraphify = GraphifyClient & { failReindex: (fail: boolean) => void }

export const isDemoGraphify = (client: GraphifyClient | undefined): client is DemoGraphify =>
  client !== undefined && "failReindex" in client

export const createDemoGraphify = ({
  connected = false,
  impactOf = impactFor,
}: {
  connected?: boolean
  impactOf?: (files: readonly string[]) => GraphifyImpact
} = {}): DemoGraphify => {
  const state = createStore<GraphifyState>(
    connected
      ? { status: "connected", stats: demoStats, impact: null }
      : { status: "unconfigured" },
  )
  let reindexFails = false
  let tokenOrigin = ""

  return {
    state,
    graphUrl: "http://127.0.0.1:7420/graph",
    tokenPresent: async (address) => {
      try {
        return new URL(address).origin === tokenOrigin
      } catch {
        return false
      }
    },
    saveToken: async (address, token) => {
      try {
        if (!token) throw new Error()
        tokenOrigin = new URL(address).origin
        return { ok: true }
      } catch {
        return { ok: false, message: "Adresse ou jeton invalide." }
      }
    },
    clearToken: async () => {
      tokenOrigin = ""
    },
    connect: async () => {
      state.update(() => ({ status: "connected", stats: demoStats, impact: null }))
    },
    stats: async () => {
      state.update(() => ({ status: "connected", stats: demoStats, impact: null }))
      return demoStats
    },
    impact: async (files) => {
      const impact = impactOf(files)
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
