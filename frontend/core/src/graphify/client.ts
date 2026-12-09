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
  readonly stats: () => Promise<GraphifyStats>
  readonly impact: (files: readonly string[]) => Promise<GraphifyImpact>
  // Present only when the server exposes a reindex tool.
  readonly reindex?: () => Promise<void>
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
