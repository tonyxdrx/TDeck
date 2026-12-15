type Result =
  | { ok: true; repo: string; nodes: number; edges: number; indexedAt: number | null }
  | { ok: false; message: string }

// Only the address the person entered is contacted; redirects are never followed.
export const graphifyStats = async (
  address: string,
  fetcher: typeof fetch = fetch,
): Promise<Result> => {
  let url: URL
  try {
    url = new URL(address)
    if (
      url.username ||
      url.password ||
      (url.protocol !== "https:" &&
        !(
          url.protocol === "http:" &&
          (url.hostname === "127.0.0.1" || url.hostname === "localhost")
        ))
    )
      throw new Error()
  } catch {
    return { ok: false, message: "Adresse invalide : utilisez HTTPS ou une adresse locale." }
  }
  const signal = AbortSignal.timeout(10000)
  let session = ""
  const call = async (body: object): Promise<unknown> => {
    const response = await fetcher(url, {
      method: "POST",
      redirect: "manual",
      signal,
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        ...(session ? { "mcp-session-id": session } : {}),
      },
      body: JSON.stringify(body),
    })
    if (response.status === 401 || response.status === 403)
      throw new Error("Authentification requise")
    if (!response.ok) throw new Error("Serveur Graphify inaccessible ou réponse refusée")
    session = response.headers.get("mcp-session-id") ?? session
    if (response.status === 202) return null
    const raw = await response.text()
    if (raw.length > 1024 * 1024) throw new Error("Réponse Graphify trop volumineuse")
    const json = response.headers.get("content-type")?.includes("text/event-stream")
      ? (raw
          .split(/\r?\n/)
          .find((line) => line.startsWith("data:"))
          ?.slice(5)
          .trim() ?? "")
      : raw
    return JSON.parse(json) as unknown
  }
  try {
    await call({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-03-26",
        capabilities: {},
        clientInfo: { name: "Novadeck", version: "1" },
      },
    })
    await call({ jsonrpc: "2.0", method: "notifications/initialized" })
    const reply = (await call({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "graph_stats", arguments: {} },
    })) as {
      error?: unknown
      result?: { isError?: boolean; structuredContent?: unknown; content?: { text?: string }[] }
    }
    if (reply.error || reply.result?.isError)
      throw new Error("Le serveur Graphify a refusé la demande")
    const value =
      reply.result?.structuredContent ?? JSON.parse(reply.result?.content?.[0]?.text ?? "null")
    const data = value as {
      repositoryId?: string
      result?: { n_nodes?: unknown; n_edges?: unknown; freshness?: { indexed_at?: string } }
    }
    if (typeof data?.result?.n_nodes !== "number" || typeof data.result.n_edges !== "number")
      throw new Error("Réponse Graphify invalide")
    const timestamp = Date.parse(data.result.freshness?.indexed_at ?? "")
    return {
      ok: true,
      repo: data.repositoryId ?? "Graphify",
      nodes: data.result.n_nodes,
      edges: data.result.n_edges,
      indexedAt: Number.isFinite(timestamp) ? timestamp : null,
    }
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error && error.message === "Authentification requise"
          ? error.message
          : "Connexion Graphify impossible. Vérifiez l’adresse et le serveur.",
    }
  }
}
