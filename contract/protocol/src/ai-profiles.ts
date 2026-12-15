export const aiProviders = [
  {
    id: "openrouter",
    name: "OpenRouter",
    url: "https://openrouter.ai/api",
    example: "deepseek/deepseek-v4-flash",
  },
  { id: "ollama", name: "Ollama Cloud", url: "https://ollama.com", example: "glm-5.3-flash" },
  { id: "deepseek", name: "DeepSeek", url: "https://api.deepseek.com/anthropic", example: "" },
  { id: "kimi", name: "Kimi", url: "https://api.moonshot.ai/anthropic", example: "" },
  { id: "glm", name: "GLM", url: "https://api.z.ai/api/anthropic", example: "" },
  { id: "minimax", name: "MiniMax", url: "https://api.minimax.io/anthropic", example: "" },
  {
    id: "qwen",
    name: "Qwen",
    url: "https://dashscope-intl.aliyuncs.com/apps/anthropic",
    example: "",
  },
  { id: "other", name: "Autre", url: "", example: "" },
] as const

export type AiProviderId = (typeof aiProviders)[number]["id"]
export type AiProfile = {
  id: string
  name: string
  provider: AiProviderId
  url: string
  model: string
  fastModel?: string
  subscription?: boolean
}
export type AiProfileView = AiProfile & { keyHint: string | null }

export type AiProfileLaunch = {
  readonly provider: AiProviderId
  readonly env: Readonly<Record<string, string>>
}

export const aiProfileId = (name: string): string =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
export const keyHint = (key: string): string => `…${key.slice(-4)}`

export const checkAiProfile = (
  draft: unknown,
  others: readonly AiProfile[],
  key?: string,
): { ok: true; profile: AiProfile } | { ok: false; errors: readonly string[] } => {
  const value = draft && typeof draft === "object" ? (draft as Record<string, unknown>) : {}
  const name = typeof value.name === "string" ? value.name.trim() : ""
  const slug = aiProfileId(name)
  const id = value.id === undefined ? slug : typeof value.id === "string" ? value.id : ""
  const provider = aiProviders.find((item) => item.id === value.provider)?.id
  const url = typeof value.url === "string" ? value.url.trim().replace(/\/+$/, "") : ""
  const model = typeof value.model === "string" ? value.model.trim() : ""
  const fastModel = typeof value.fastModel === "string" ? value.fastModel.trim() : ""
  const errors: string[] = []
  if (!name || name.length > 40 || !slug)
    errors.push("Le nom doit contenir au plus 40 caractères et produire un identifiant.")
  if (!id || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) errors.push("Identifiant de profil invalide.")
  if (
    others.some((other) => other.id !== id && aiProfileId(other.name) === slug) ||
    (value.id === undefined && others.some((other) => other.id === id))
  )
    errors.push("Ce nom de profil existe déjà.")
  if (!provider) errors.push("Fournisseur invalide.")
  try {
    const parsed = new URL(url)
    if (
      parsed.protocol !== "https:" &&
      !(parsed.protocol === "http:" && ["localhost", "127.0.0.1"].includes(parsed.hostname))
    )
      throw new Error()
    if (parsed.username || parsed.password || parsed.search || parsed.hash) throw new Error()
  } catch {
    errors.push("L'URL doit être en HTTPS ou locale en HTTP.")
  }
  if (/\/v1$/i.test(url)) errors.push("Saisissez l'URL sans /v1 à la fin.")
  if (!model || /\s/.test(model)) errors.push("Le modèle est obligatoire et sans espace.")
  if (
    (value.fastModel !== undefined && typeof value.fastModel !== "string") ||
    /\s/.test(fastModel)
  )
    errors.push("Le modèle rapide doit être sans espace.")
  if (value.subscription !== undefined && typeof value.subscription !== "boolean")
    errors.push("Le réglage d'abonnement est invalide.")
  if (key !== undefined && (!key || key.length > 512 || /\s/.test(key)))
    errors.push("La clé doit être non vide, sans espace et contenir au plus 512 caractères.")
  if (errors.length || !provider) return { ok: false, errors }
  return {
    ok: true,
    profile: {
      id,
      name,
      provider,
      url,
      model,
      ...(fastModel ? { fastModel } : {}),
      ...(value.subscription === true && { subscription: true }),
    },
  }
}
