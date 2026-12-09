import { createStore } from "../store"
import { describe, expect, it } from "../test"
import {
  unconfiguredGraphifyClient,
  type GraphifyClient,
  type GraphifyImpact,
  type GraphifyState,
  type GraphifyStats,
} from "./client"

const createFakeClient = (options?: {
  readonly withReindex?: boolean
}): {
  readonly client: GraphifyClient
  readonly setError: (message: string) => void
  readonly reindexCalls: () => number
} => {
  const sampleStats: GraphifyStats = {
    repo: "tonyxdrx/TDeck",
    nodes: 28509,
    edges: 83300,
    indexedAt: 1_765_100_000_000,
  }
  const state = createStore<GraphifyState>({ status: "connecting" })
  let reindexCount = 0

  const client: GraphifyClient = {
    state,
    graphUrl: "http://127.0.0.1:7420/graph",
    stats: async () => {
      state.update(() => ({ status: "connected", stats: sampleStats, impact: null }))
      return sampleStats
    },
    impact: async (files): Promise<GraphifyImpact> => {
      const impact: GraphifyImpact = {
        files: files.length * 3,
        tests: files.length * 2,
      }
      state.update((prev) => (prev.status === "connected" ? { ...prev, impact } : prev))
      return impact
    },
    ...(options?.withReindex
      ? {
          reindex: async () => {
            reindexCount += 1
          },
        }
      : {}),
  }

  return {
    client,
    setError: (message) => {
      state.update(() => ({ status: "error", message }))
    },
    reindexCalls: () => reindexCount,
  }
}

describe("GraphifyClient", () => {
  it("exposes an unconfigured state with no reindex tool when absent", async () => {
    expect(unconfiguredGraphifyClient.state.getSnapshot()).toEqual({ status: "unconfigured" })
    expect(unconfiguredGraphifyClient.graphUrl).toBeNull()
    expect(unconfiguredGraphifyClient.reindex).toBeUndefined()
    await expect(unconfiguredGraphifyClient.stats()).rejects.toThrow("Graphify is not configured")
    await expect(unconfiguredGraphifyClient.impact(["src/a.ts"])).rejects.toThrow(
      "Graphify is not configured",
    )
  })

  it("observes connecting, connected, and error transitions with a fake client", async () => {
    const { client, setError } = createFakeClient()
    const observed: GraphifyState["status"][] = [client.state.getSnapshot().status]
    const stop = client.state.subscribe(() => {
      observed.push(client.state.getSnapshot().status)
    })

    const stats = await client.stats()
    expect(stats.repo).toBe("tonyxdrx/TDeck")
    expect(stats.nodes).toBe(28509)
    expect(stats.edges).toBe(83300)

    const impact = await client.impact(["a.ts"])
    expect(impact).toEqual({ files: 3, tests: 2 })
    expect(client.state.getSnapshot()).toEqual({
      status: "connected",
      stats,
      impact,
    })

    setError("Serveur Graphify injoignable")
    expect(client.state.getSnapshot()).toEqual({
      status: "error",
      message: "Serveur Graphify injoignable",
    })
    expect(observed).toEqual(["connecting", "connected", "connected", "error"])
    stop()
  })

  it("exposes reindex only when the tool exists", async () => {
    const withoutReindex = createFakeClient({ withReindex: false })
    expect(withoutReindex.client.reindex).toBeUndefined()

    const withReindex = createFakeClient({ withReindex: true })
    expect(withReindex.client.reindex).toBeDefined()
    await withReindex.client.reindex?.()
    expect(withReindex.reindexCalls()).toBe(1)
  })
})
