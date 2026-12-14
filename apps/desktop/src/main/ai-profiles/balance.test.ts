import { expect, it, vi } from "vitest"

import { keepDeepSeekBalance, readBalance } from "./balance.js"

const secret = "sk-fake-secret-1234"
const view = {
  id: "ds",
  name: "DeepSeek",
  provider: "deepseek" as const,
  url: "https://api.deepseek.com/anthropic",
  model: "deepseek-v4-flash",
  keyHint: "…1234",
}
type Fetch = typeof globalThis.fetch
const answer = (body: unknown, status = 200) =>
  vi.fn<Fetch>(async () => new Response(JSON.stringify(body), { status }))
const good = {
  is_available: true,
  balance_infos: [{ currency: "CNY", total_balance: "12.34", granted_balance: "0" }],
}
const host = (fetch: Fetch, key: string | null = secret, now = () => 0) => ({
  profiles: { list: () => [view], key: async () => key ?? undefined },
  fetch,
  now,
})

it("reads the amounts and sends the key only as a bearer, without following redirects", async () => {
  const fetch = answer(good)
  expect(await keepDeepSeekBalance(host(fetch))()).toEqual({
    ok: true,
    balances: [{ currency: "CNY", total: "12.34" }],
  })
  const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(url).toBe("https://api.deepseek.com/user/balance")
  expect(init.headers).toMatchObject({ Authorization: `Bearer ${secret}` })
  expect(init.redirect).toBe("error")
})

it("says why it is unknown, never with the key", async () => {
  expect(readBalance(401, {})).toEqual({ ok: false, reason: "clé refusée" })
  expect(readBalance(500, { error: secret })).toEqual({ ok: false, reason: "erreur HTTP 500" })
  expect(readBalance(200, { balance_infos: [] }).ok).toBe(false)
  const refused = await keepDeepSeekBalance(host(answer({ message: secret }, 401)))()
  const broken = await keepDeepSeekBalance(
    host(
      vi.fn<Fetch>(async () => {
        throw new Error(`failed with ${secret}`)
      }),
    ),
  )()
  expect(refused).toEqual({ ok: false, reason: "clé refusée" })
  expect(broken).toEqual({ ok: false, reason: "fournisseur injoignable" })
  expect(JSON.stringify([refused, broken])).not.toContain(secret)
})

it("makes no call without a profile or a key", async () => {
  const fetch = answer(good)
  expect(await keepDeepSeekBalance(host(fetch, null))()).toEqual({
    ok: false,
    reason: "clé absente",
  })
  const none = keepDeepSeekBalance({
    profiles: { list: () => [{ ...view, provider: "other" as const }], key: async () => secret },
    fetch,
  })
  expect(await none()).toEqual({ ok: false, reason: "aucun profil DeepSeek" })
  expect(fetch).not.toHaveBeenCalled()
})

it("asks the provider at most once in five minutes", async () => {
  let time = 0
  const fetch = answer(good)
  const balance = keepDeepSeekBalance(host(fetch, secret, () => time))
  await Promise.all([balance(), balance()])
  time = 4 * 60_000
  await balance()
  expect(fetch).toHaveBeenCalledTimes(1)
  time = 5 * 60_000
  await balance()
  expect(fetch).toHaveBeenCalledTimes(2)
})
