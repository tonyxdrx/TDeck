import type { GraphifyClient, GraphifyState } from "@novadeck/core/graphify/client"
import { createStore } from "@novadeck/core/store"
import { render } from "@novadeck/test-kit/render"
import { act } from "react"
import { vi } from "vitest"

import { describe, expect, it } from "../test"
import { GraphifySection } from "./GraphifySection"

const connectedClient = (options?: {
  readonly withReindex?: boolean
  readonly graphUrl?: string | null
}): {
  readonly client: GraphifyClient
  readonly state: ReturnType<typeof createStore<GraphifyState>>
  readonly reindex: ReturnType<typeof vi.fn<() => Promise<void>>>
} => {
  const state = createStore<GraphifyState>({
    status: "connected",
    stats: {
      repo: "tonyxdrx/TDeck",
      nodes: 28509,
      edges: 83300,
      indexedAt: 1_765_100_000_000,
    },
    impact: { files: 3, tests: 2 },
  })
  const reindex = vi.fn<() => Promise<void>>().mockResolvedValue(undefined)
  const client: GraphifyClient = {
    state,
    graphUrl: options?.graphUrl === undefined ? "http://127.0.0.1:7420/graph" : options.graphUrl,
    stats: async () => ({
      repo: "tonyxdrx/TDeck",
      nodes: 28509,
      edges: 83300,
      indexedAt: 1_765_100_000_000,
    }),
    impact: async (files) => ({ files: files.length * 2, tests: files.length }),
    ...(options?.withReindex ? { reindex } : {}),
  }
  return { client, state, reindex }
}

describe("GraphifySection", () => {
  it("connects to the saved address when the person clicks Connecter", () => {
    localStorage.setItem("novadeck.graphify.address", "https://example.test/mcp")
    const { client } = connectedClient()
    const connect = vi.fn<NonNullable<GraphifyClient["connect"]>>().mockResolvedValue(undefined)
    const page = render(<GraphifySection client={{ ...client, connect }} />)
    const button = [...page.container.querySelectorAll("button")].find(
      (item) => item.textContent === "Connecter",
    )
    act(() => button?.click())
    expect(connect).toHaveBeenCalledWith("https://example.test/mcp")
    localStorage.removeItem("novadeck.graphify.address")
  })
  it("renders unconfigured state without a Connecter button", () => {
    const page = render(<GraphifySection />)
    expect(page.container.textContent).toContain("Graphify")
    expect(page.container.textContent).toContain("Graphify non connecté")
    expect(page.container.querySelector("button")).toBeNull()
  })

  it("renders connected stats, mini-graph, impact, and action buttons", async () => {
    const { client, reindex } = connectedClient({ withReindex: true })
    const onOpenGraph = vi.fn<(url: string) => void>()
    const page = render(<GraphifySection client={client} onOpenGraph={onOpenGraph} />)

    expect(page.container.textContent).toContain("connecté")
    expect(page.container.querySelector("svg.graphify-graph")).not.toBeNull()
    expect(page.container.textContent).toContain("tonyxdrx/TDeck")
    expect(page.container.textContent).toContain("28")
    expect(page.container.textContent).toContain("509 nœuds")
    expect(page.container.textContent).toContain("83")
    expect(page.container.textContent).toContain("300 liens")
    expect(page.container.textContent).toContain("Impact des changements en cours")
    expect(page.container.textContent).toContain("3 fichiers, 2 tests liés")

    const buttons = [...page.container.querySelectorAll("button")]
    expect(buttons.map((b) => b.textContent)).toEqual(["Ouvrir le graphe", "Réindexer"])
    act(() => buttons[0]?.click())
    expect(onOpenGraph).toHaveBeenCalledWith("http://127.0.0.1:7420/graph")
    await act(async () => {
      buttons[1]?.click()
      await Promise.resolve()
    })
    expect(reindex).toHaveBeenCalledOnce()
  })

  it("omits Réindexer when the client has no reindex tool", () => {
    const { client } = connectedClient({ withReindex: false })
    const page = render(<GraphifySection client={client} />)
    const buttons = [...page.container.querySelectorAll("button")]
    expect(buttons.map((b) => b.textContent)).toEqual(["Ouvrir le graphe"])
  })

  it("renders error and connecting states reactively", () => {
    const { client, state } = connectedClient({ withReindex: true })
    const page = render(<GraphifySection client={client} />)

    act(() => state.update(() => ({ status: "connecting" })))
    expect(page.container.textContent).toContain("connexion…")

    act(() => state.update(() => ({ status: "error", message: "Serveur Graphify hors ligne" })))
    expect(page.container.textContent).toContain("erreur")
    expect(page.container.textContent).toContain("Serveur Graphify hors ligne")
  })

  it("shows a visible error and re-enables Réindexer when reindex rejects", async () => {
    const { client, reindex } = connectedClient({ withReindex: true })
    reindex.mockRejectedValueOnce(new Error("Indexation impossible"))
    const page = render(<GraphifySection client={client} />)

    const button = [...page.container.querySelectorAll("button")].find(
      (b) => b.textContent === "Réindexer",
    )
    expect(button).toBeDefined()

    await act(async () => {
      button?.click()
      await Promise.resolve()
    })

    expect(page.container.querySelector(".graphify-error")?.textContent).toBe(
      "Indexation impossible",
    )
    expect(button?.disabled).toBe(false)
    expect(button?.textContent).toBe("Réindexer")
  })

  it("omits the impact line when changedFiles is empty and updates it when files change", async () => {
    const { client } = connectedClient({ withReindex: true })
    const page = render(<GraphifySection client={client} changedFiles={[]} />)
    expect(page.container.querySelector(".graphify-impact")).toBeNull()

    await act(async () => {
      page.rerender(<GraphifySection client={client} changedFiles={["a.ts", "b.ts"]} />)
      await Promise.resolve()
    })
    expect(page.container.querySelector(".graphify-impact")?.textContent).toContain(
      "4 fichiers, 2 tests liés",
    )

    await act(async () => {
      page.rerender(<GraphifySection client={client} changedFiles={[]} />)
      await Promise.resolve()
    })
    expect(page.container.querySelector(".graphify-impact")).toBeNull()
  })
})
