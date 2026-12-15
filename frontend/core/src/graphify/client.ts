import { createStore, type Store } from "../store"

// Summary of the repository's Graphify index.
export type GraphifyStats = {
  readonly repo: string
  readonly nodes: number
  readonly edges: number
  readonly indexedAt: number | null
}

// Files and tests affected by a set of changed files.
export type GraphifyImpact = {
  readonly files: number
  readonly tests: number
}

// Observable connection and data state of a Graphify client.
export type GraphifyState =
  | { readonly status: "unconfigured" }
  | { readonly status: "connecting" }
  | {
      readonly status: "connected"
      readonly stats: GraphifyStats
      readonly impact: GraphifyImpact | null
    }
  | { readonly status: "error"; readonly message: string }

// Client for a user-configured Graphify MCP server.
export type GraphifyClient = {
  readonly state: Store<GraphifyState>
  readonly graphUrl: string | null
  readonly connect?: (url: string) => Promise<void>
  readonly tokenPresent?: (url: string) => Promise<boolean>
  readonly saveToken?: (url: string, token: string) => Promise<{ ok: boolean; message?: string }>
  readonly clearToken?: () => Promise<void>
  readonly stats: () => Promise<GraphifyStats>
  readonly impact: (files: readonly string[]) => Promise<GraphifyImpact>
  // Present only when the server exposes a reindex tool.
  readonly reindex?: () => Promise<void>
}

export const createGraphifyClient = (
  request: (
    url: string,
  ) => Promise<
    | { ok: true; repo: string; nodes: number; edges: number; indexedAt: number | null }
    | { ok: false; message: string }
  >,
): GraphifyClient => {
  const state = createStore<GraphifyState>({ status: "unconfigured" })
  let url = ""
  let generation = 0
  const stats = async (): Promise<GraphifyStats> => {
    const result = await request(url)
    if (!result.ok) throw new Error(result.message)
    return {
      repo: result.repo,
      nodes: result.nodes,
      edges: result.edges,
      indexedAt: result.indexedAt,
    }
  }
  return {
    state,
    graphUrl: null,
    stats,
    impact: () => Promise.reject(new Error("Impact indisponible sur ce serveur")),
    connect: async (address) => {
      url = address
      const current = ++generation
      state.update(() => ({ status: "connecting" }))
      try {
        const result = await stats()
        if (generation === current)
          state.update(() => ({ status: "connected", stats: result, impact: null }))
      } catch (error) {
        if (generation === current)
          state.update(() => ({
            status: "error",
            message: error instanceof Error ? error.message : "Serveur Graphify inaccessible",
          }))
      }
    },
  }
}

const unconfiguredState: Store<GraphifyState> = createStore<GraphifyState>({
  status: "unconfigured",
})

// Absent implementation used when no Graphify server is configured.
export const unconfiguredGraphifyClient: GraphifyClient = {
  state: unconfiguredState,
  graphUrl: null,
  stats: () => Promise.reject(new Error("Graphify is not configured")),
  impact: () => Promise.reject(new Error("Graphify is not configured")),
}
