import { describe, expect, it, vi } from "vitest"

import { graphifyStats } from "./client.js"

describe("Graphify MCP", () => {
  it("initializes a session and reads graph statistics", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: {} }), {
          headers: { "mcp-session-id": "session" },
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 202 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            result: {
              structuredContent: { repositoryId: "repo", result: { n_nodes: 5, n_edges: 9 } },
            },
          }),
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            result: {
              structuredContent: {
                repositories: [{ repositoryId: "repo", fullName: "tonyxdrx/TDeck" }],
              },
            },
          }),
        ),
      )
    expect(await graphifyStats("https://example.test/mcp", fetcher)).toEqual({
      ok: true,
      repo: "tonyxdrx/TDeck",
      nodes: 5,
      edges: 9,
      indexedAt: null,
    })
    expect(fetcher).toHaveBeenCalledTimes(4)
    expect(fetcher.mock.calls[2]?.[1]).toMatchObject({
      redirect: "manual",
      headers: { "mcp-session-id": "session" },
    })
  })

  it("refuses insecure addresses without contacting them and reports authentication", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 401 }))
    expect(await graphifyStats("http://example.test/mcp", fetcher)).toMatchObject({ ok: false })
    expect(fetcher).not.toHaveBeenCalled()
    expect(await graphifyStats("https://example.test/mcp", fetcher)).toEqual({
      ok: false,
      message: "Jeton Graphify absent ou authentification requise.",
    })
  })
})
