import type { AiProfile } from "@novadeck/protocol/ai-profiles"

type Result = { ok: true } | { ok: false; message: string }
type ToolChoice = { type: "tool"; name: string } | { type: "auto" }
export const probeRequest = (
  profile: AiProfile,
  key: string,
  toolChoice: ToolChoice = { type: "tool", name: "ping" },
): { url: string; init: RequestInit } => ({
  url: `${profile.url}/v1/messages`,
  init: {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: profile.model,
      max_tokens: 64,
      messages: [{ role: "user", content: "Utilise ping." }],
      tools: [
        { name: "ping", description: "Ping", input_schema: { type: "object", properties: {} } },
      ],
      tool_choice: toolChoice,
    }),
  },
})

export const readProbe = (status: number, body: unknown): Result => {
  const data =
    body && typeof body === "object"
      ? (body as { content?: unknown; error?: { message?: unknown } })
      : {}
  if (status >= 200 && status < 300)
    return Array.isArray(data.content) &&
      data.content.some(
        (block: unknown) =>
          block && typeof block === "object" && "type" in block && block.type === "tool_use",
      )
      ? { ok: true }
      : {
          ok: false,
          message:
            "Le modèle répond mais n'appelle pas d'outil : il ne convient pas à Claude Code.",
        }
  const messages: Record<number, string> = {
    401: "Clé refusée.",
    403: "Clé refusée.",
    402: "Crédit épuisé.",
    404: "Modèle introuvable : vérifiez le nom.",
    429: "Limite atteinte, réessayez plus tard.",
  }
  const detail =
    typeof data.error?.message === "string" ? ` : ${data.error.message.slice(0, 200)}` : ""
  return { ok: false, message: messages[status] ?? `Erreur HTTP ${status}${detail}` }
}

export const probeAiProfile = async (
  profile: AiProfile,
  key: string,
  fetchFn: typeof fetch = fetch,
  timeoutMs = 15_000,
): Promise<Result> => {
  const signal = AbortSignal.timeout(timeoutMs)
  const send = async (toolChoice?: ToolChoice) => {
    const request = probeRequest(profile, key, toolChoice)
    // A redirect never takes the key elsewhere: the profile's own address answers, or none.
    const response = await fetchFn(request.url, { ...request.init, redirect: "error", signal })
    const body: unknown = await response.json().catch(() => undefined)
    return { status: response.status, body }
  }
  try {
    let { status, body } = await send()
    // Some providers refuse a forced tool, as DeepSeek in thinking mode does with a 400;
    // the model is asked once more, with the choice left to it.
    if (status === 400 && JSON.stringify(body ?? "").includes("tool_choice"))
      ({ status, body } = await send({ type: "auto" }))
    const result = readProbe(status, body)
    return result.ok || !key
      ? result
      : { ok: false, message: result.message.replaceAll(key, "[masqué]") }
  } catch {
    return {
      ok: false,
      message: signal.aborted ? "Pas de réponse en 15 s" : "Fournisseur injoignable",
    }
  }
}
