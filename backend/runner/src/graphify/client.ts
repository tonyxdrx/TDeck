type Result =
  | { ok: true; repo: string; nodes: number; edges: number; indexedAt: number | null }
  | { ok: false; message: string }

// Only the address the person entered is contacted; redirects are never followed.
export const graphifyStats = async (
  address: string,
  fetcher: typeof fetch = fetch,
  token?: string,
): Promise<Result> => {
  let url: URL
  try {
    url = new URL(address)
    if (
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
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
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(session ? { "mcp-session-id": session } : {}),
      },
      body: JSON.stringify(body),
    })
    if (response.status === 401 || response.status === 403)
      throw new Error(
        token ? "Jeton refusé par Graphify." : "Jeton Graphify absent ou authentification requise.",
      )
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
    let name: string | undefined
    try {
      const repositories = (await call({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: { name: "list_repositories", arguments: {} },
      })) as { result?: { structuredContent?: unknown; content?: { text?: string }[] } }
      const listing = (repositories.result?.structuredContent ??
        JSON.parse(repositories.result?.content?.[0]?.text ?? "null")) as {
        repositories?: { repositoryId?: string; fullName?: string }[]
        result?: { repositories?: { repositoryId?: string; fullName?: string }[] }
      }
      name = (listing?.repositories ?? listing?.result?.repositories ?? []).find(
        (repo) => repo.repositoryId === data.repositoryId,
      )?.fullName
    } catch {
      /* Stats remain useful when repository names are unavailable. */
    }
    const timestamp = Date.parse(data.result.freshness?.indexed_at ?? "")
    return {
      ok: true,
      repo:
        name && /^[\w.-]+\/[\w.-]+$/.test(name) && (!token || !name.includes(token))
          ? name
          : "Dépôt Graphify",
      nodes: data.result.n_nodes,
      edges: data.result.n_edges,
      indexedAt: Number.isFinite(timestamp) ? timestamp : null,
    }
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error &&
        (error.message === "Jeton refusé par Graphify." ||
          error.message === "Jeton Graphify absent ou authentification requise.")
          ? error.message
          : "Connexion Graphify impossible. Vérifiez l’adresse et le serveur.",
    }
  }
}
