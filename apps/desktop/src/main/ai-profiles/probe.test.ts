import { expect, it, vi } from "vitest"

import { probeAiProfile, probeRequest, readProbe } from "./probe.js"

const profile = {
  id: "test",
  name: "Test",
  provider: "other" as const,
  url: "https://example.test",
  model: "model",
}
it("constructs the forced tool request", () => {
  const { url, init } = probeRequest(profile, "fake")
  expect(url).toBe("https://example.test/v1/messages")
  expect(init.method).toBe("POST")
  expect(init.headers).toEqual({
    Authorization: "Bearer fake",
    "anthropic-version": "2023-06-01",
    "content-type": "application/json",
  })
  expect(JSON.parse(init.body as string)).toMatchObject({
    model: "model",
    max_tokens: 64,
    messages: [{ role: "user" }],
    tools: [{ name: "ping", input_schema: { type: "object", properties: {} } }],
    tool_choice: { type: "tool", name: "ping" },
  })
})
it("interprets responses", () => {
  expect(readProbe(200, { content: [{ type: "tool_use" }] })).toEqual({ ok: true })
  expect(readProbe(200, {}).ok).toBe(false)
  for (const status of [401, 403, 402, 404, 429, 500]) expect(readProbe(status, {}).ok).toBe(false)
  expect(readProbe(500, { error: { message: "oops" } })).toEqual({
    ok: false,
    message: "Erreur HTTP 500 : oops",
  })
})
it("asks once more without forcing the tool when the provider refuses a forced one", async () => {
  const refusal = () =>
    new Response(
      JSON.stringify({
        error: {
          type: "invalid_request_error",
          message: "Thinking mode does not support this tool_choice",
        },
      }),
      { status: 400 },
    )
  const choices = (fetchFn: ReturnType<typeof vi.fn<typeof fetch>>) =>
    fetchFn.mock.calls.map(([, init]) => JSON.parse(init?.body as string).tool_choice)
  const thinking = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(refusal())
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ content: [{ type: "tool_use" }] }), { status: 200 }),
    )
  expect(await probeAiProfile(profile, "fake", thinking)).toEqual({ ok: true })
  expect(choices(thinking)).toEqual([{ type: "tool", name: "ping" }, { type: "auto" }])
  const stillRefused = vi.fn<typeof fetch>().mockImplementation(async () => refusal())
  expect((await probeAiProfile(profile, "fake", stillRefused)).ok).toBe(false)
  expect(stillRefused).toHaveBeenCalledTimes(2)
  const otherError = vi
    .fn<typeof fetch>()
    .mockResolvedValue(
      new Response(JSON.stringify({ error: { message: "bad model" } }), { status: 400 }),
    )
  expect(await probeAiProfile(profile, "fake", otherError)).toEqual({
    ok: false,
    message: "Erreur HTTP 400 : bad model",
  })
  expect(otherError).toHaveBeenCalledTimes(1)
})
it("handles fake fetch responses, network errors and timeouts without exposing the key", async () => {
  const success = vi
    .fn<typeof fetch>()
    .mockResolvedValue(
      new Response(JSON.stringify({ content: [{ type: "tool_use" }] }), { status: 200 }),
    )
  expect(await probeAiProfile(profile, "fake", success)).toEqual({ ok: true })
  const failure = vi
    .fn<typeof fetch>()
    .mockResolvedValue(
      new Response(JSON.stringify({ error: { message: "fake" } }), { status: 500 }),
    )
  expect(await probeAiProfile(profile, "fake", failure)).toEqual({
    ok: false,
    message: "Erreur HTTP 500 : [masqué]",
  })
  const offline = vi.fn<typeof fetch>().mockRejectedValue(new Error("fake"))
  expect(await probeAiProfile(profile, "fake", offline)).toEqual({
    ok: false,
    message: "Fournisseur injoignable",
  })
  const timeout: typeof fetch = async (_url, init) =>
    new Promise((_resolve, reject) =>
      init?.signal?.addEventListener("abort", () => reject(new Error("timeout"))),
    )
  expect(await probeAiProfile(profile, "fake", timeout, 5)).toEqual({
    ok: false,
    message: "Pas de réponse en 15 s",
  })
})
