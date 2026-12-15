import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterEach, describe, expect, it, vi } from "vitest"

import type { KeyStorage } from "../transcript-key.js"
import { keepAiProfiles, registerAiProfilesIpc } from "./store.js"

const key = "sk-or-v1-fakefakefakefake1234"
const draft = {
  name: "DeepSeek",
  provider: "openrouter",
  url: "https://openrouter.ai/api",
  model: "deepseek/deepseek-v4-flash",
}

// Wraps by reversing and tagging, as Windows' DPAPI keeps no keyring tag to check.
const storage = (available = true): KeyStorage => ({
  isAsyncEncryptionAvailable: async () => available,
  encryptStringAsync: async (text) => Buffer.from(`v10${[...text].toReversed().join("")}`),
  decryptStringAsync: async (wrapped) => ({
    result: [...wrapped.subarray(3).toString()].toReversed().join(""),
    shouldReEncrypt: false,
  }),
  getSelectedStorageBackend: () => "unknown",
})

const log = { warn: vi.fn<() => void>(), info: vi.fn<() => void>() } as never
let folder = ""
const kept = (available = true) => {
  folder = mkdtempSync(join(tmpdir(), "ai-profiles-"))
  const file = join(folder, "ai-profiles.json")
  return {
    file,
    profiles: keepAiProfiles({ file, storage: storage(available), platform: "win32", log }),
  }
}
afterEach(() => rmSync(folder, { recursive: true, force: true }))

describe("the AI profiles kept by the main process", () => {
  it("keeps a key wrapped, never in the clear, and shows only its hint", async () => {
    const { file, profiles } = kept()
    const saved = await profiles.save(draft, key)
    expect(saved).toMatchObject({ ok: true, profiles: [{ id: "deepseek", keyHint: "…1234" }] })
    expect(readFileSync(file, "utf8")).not.toContain(key)
    expect(JSON.stringify(profiles.list())).not.toContain(key)
    expect(await profiles.key("deepseek")).toBe(key)
  })

  it("refuses to keep a key the system can't wrap", async () => {
    const { profiles } = kept(false)
    expect(await profiles.save(draft, key)).toMatchObject({ ok: false })
    expect(profiles.list()).toEqual([])
  })

  it("keeps the saved key when a change gives none, and reads back after a restart", async () => {
    const { file, profiles } = kept()
    await profiles.save(draft, key)
    await profiles.save({ ...draft, id: "deepseek", model: "deepseek/deepseek-v4-pro" }, "")
    const again = keepAiProfiles({ file, storage: storage(), platform: "win32", log })
    expect(again.list()).toMatchObject([{ model: "deepseek/deepseek-v4-pro", keyHint: "…1234" }])
    expect(await again.key("deepseek")).toBe(key)
  })

  it("reads an old profile and persists the subscription setting without exposing its key", async () => {
    const { file, profiles } = kept()
    await profiles.save(draft, key)
    const old = keepAiProfiles({ file, storage: storage(), platform: "win32", log })
    expect(old.list()[0]?.subscription).toBeUndefined()
    await old.save({ ...draft, id: "deepseek", subscription: true }, "")
    const restored = keepAiProfiles({ file, storage: storage(), platform: "win32", log })
    expect(restored.list()[0]?.subscription).toBe(true)
    expect(JSON.stringify(restored.list())).not.toContain(key)
    expect(readFileSync(file, "utf8")).not.toContain(key)
    await restored.save({ ...draft, id: "deepseek", subscription: false }, "")
    expect(restored.list()[0]?.subscription).toBeUndefined()
  })

  it("gives the runner each profile's variables, and none for one deleted", async () => {
    const { profiles } = kept()
    await profiles.save(draft, key)
    expect((await profiles.envs("/profiles")).deepseek).toMatchObject({
      provider: draft.provider,
      env: { ANTHROPIC_AUTH_TOKEN: key, CLAUDE_CONFIG_DIR: "/profiles" },
    })
    await profiles.remove("deepseek")
    expect(await profiles.envs("/profiles")).toEqual({})
  })

  it("answers no sender but the app's own page, and tells each change", async () => {
    const { profiles } = kept()
    const handlers = new Map<string, (...args: unknown[]) => unknown>()
    const changed = vi.fn<() => void>()
    registerAiProfilesIpc(
      { handle: (channel: string, handler: never) => void handlers.set(channel, handler) } as never,
      {
        window: (event: { own?: boolean }) => (event.own ? {} : undefined),
        profiles,
        fetch: vi.fn<typeof fetch>(),
        changed,
      } as never,
    )
    const save = handlers.get("novadeck:save-ai-profile")!
    expect(await save({}, draft, key)).toMatchObject({ ok: false })
    expect(await save({ own: true }, draft, key)).toMatchObject({ ok: true })
    expect(changed).toHaveBeenCalledOnce()
    expect(await handlers.get("novadeck:ai-profiles")!({})).toEqual([])
  })
})
