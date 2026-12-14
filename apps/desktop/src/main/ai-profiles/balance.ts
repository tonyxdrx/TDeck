import type { AiProfileView } from "@novadeck/protocol/ai-profiles"
import type { DeepSeekBalance } from "@novadeck/protocol/bridge"

// The DeepSeek profile's prepaid balance, read from the provider's free balance endpoint. The
// key stays in the main process: only the amounts, or a short reason, go to the page.

const balanceUrl = "https://api.deepseek.com/user/balance"
const keptFor = 5 * 60_000

const amountsOf = (body: unknown): DeepSeekBalance => {
  const infos = (body as { balance_infos?: unknown } | null)?.balance_infos
  if (!Array.isArray(infos)) return { ok: false, reason: "réponse inattendue" }
  const balances = infos.flatMap((info: unknown) => {
    const { currency, total_balance: total } = (info ?? {}) as Record<string, unknown>
    return typeof currency === "string" && typeof total === "string" && total.trim()
      ? [{ currency: currency.slice(0, 8), total: total.trim().slice(0, 24) }]
      : []
  })
  return balances.length ? { ok: true, balances } : { ok: false, reason: "réponse inattendue" }
}

export const readBalance = (status: number, body: unknown): DeepSeekBalance =>
  status >= 200 && status < 300
    ? amountsOf(body)
    : {
        ok: false,
        reason: status === 401 || status === 403 ? "clé refusée" : `erreur HTTP ${status}`,
      }

export const keepDeepSeekBalance = (host: {
  readonly profiles: {
    readonly list: () => readonly AiProfileView[]
    readonly key: (id: string) => Promise<string | undefined>
  }
  readonly fetch: (url: string, init: RequestInit) => Promise<Response>
  readonly now?: () => number
  readonly timeoutMs?: number
}): (() => Promise<DeepSeekBalance>) => {
  const { profiles, fetch, now = Date.now, timeoutMs = 10_000 } = host
  let held:
    | {
        readonly id: string
        readonly hint: string | null
        readonly at: number
        readonly answer: DeepSeekBalance
      }
    | undefined
  let pending: Promise<DeepSeekBalance> | undefined
  const read = async (key: string): Promise<DeepSeekBalance> => {
    try {
      // A redirect never takes the key elsewhere.
      const response = await fetch(balanceUrl, {
        headers: { Authorization: `Bearer ${key}`, accept: "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(timeoutMs),
      })
      const body: unknown = await response.json().catch(() => undefined)
      return readBalance(response.status, body)
    } catch {
      return { ok: false, reason: "fournisseur injoignable" }
    }
  }
  return async () => {
    const profile = profiles.list().find((each) => each.provider === "deepseek")
    if (!profile) return { ok: false, reason: "aucun profil DeepSeek" }
    if (held?.id === profile.id && held.hint === profile.keyHint && now() - held.at < keptFor)
      return held.answer
    const key = await profiles.key(profile.id)
    if (key === undefined) return { ok: false, reason: "clé absente" }
    pending ??= read(key)
      .then((answer) => {
        held = { id: profile.id, hint: profile.keyHint, at: now(), answer }
        return answer
      })
      .finally(() => {
        pending = undefined
      })
    return pending
  }
}
