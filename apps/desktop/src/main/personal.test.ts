import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import type { IpcMain } from "electron"

import {
  personalSettingsChannel,
  phoneNoticeChannel,
  setPersonalSettingsChannel,
  testPhoneChannel,
} from "../bridge.js"
import { defaultPersonalSettings } from "../personal.js"
import { describe, expect, it } from "../test.js"
import { keepPersonal, phoneNoticeOf, registerPersonalIpc, sendPhone } from "./personal.js"

// A fetch that keeps what it was asked and answers `status`.
const recording = (status = 200) => {
  const calls: { url: string; init: RequestInit }[] = []
  const fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    return new Response(null, { status })
  }) as typeof globalThis.fetch
  return { calls, fetch }
}

// The handlers `registerPersonalIpc` registers, by channel.
const registered = (
  personal: ReturnType<typeof keepPersonal>,
  fetch: typeof globalThis.fetch,
  logs: string[] = [],
) => {
  const handlers = new Map<string, (...args: unknown[]) => unknown>()
  const ipc: Pick<IpcMain, "handle" | "on"> = {
    handle: (channel, listener) => {
      handlers.set(channel, listener as (...args: unknown[]) => unknown)
    },
    on: (channel, listener) => {
      handlers.set(channel, listener as (...args: unknown[]) => unknown)
      return ipc as IpcMain
    },
  }
  registerPersonalIpc(ipc, {
    window: (event) => ((event as { own?: boolean }).own ? "window" : undefined),
    personal,
    fetch,
    log: (message) => logs.push(message),
  })
  return (channel: string) => handlers.get(channel)!
}

describe("keeping the personal settings", () => {
  it("gives the defaults when the file is missing or broken, and reads back a change", async () => {
    const folder = await mkdtemp(join(tmpdir(), "novadeck-personal-"))
    try {
      const file = join(folder, "personal.json")
      expect(keepPersonal(file).current()).toEqual(defaultPersonalSettings)
      await writeFile(file, "{not json")
      const personal = keepPersonal(file)
      expect(personal.current()).toEqual(defaultPersonalSettings)
      const changed = await personal.change({
        shell: "pwsh",
        phone: { address: "my-topic", needs: false },
      })
      expect(changed).toEqual({
        shell: "pwsh",
        phone: { address: "my-topic", needs: false, finished: true },
      })
      expect(keepPersonal(file).current()).toEqual(changed)
    } finally {
      await rm(folder, { recursive: true, force: true })
    }
  })
})

describe("personal settings IPC", () => {
  it("answers and changes only for the app's own window", async () => {
    const folder = await mkdtemp(join(tmpdir(), "novadeck-personal-ipc-"))
    try {
      const personal = keepPersonal(join(folder, "personal.json"))
      const handler = registered(personal, recording().fetch)
      const get = handler(personalSettingsChannel)
      const set = handler(setPersonalSettingsChannel)
      expect(await set({ own: false }, { shell: "pwsh" })).toEqual(defaultPersonalSettings)
      expect(personal.current()).toEqual(defaultPersonalSettings)
      const saved = (await set({ own: true }, { shell: "powershell" })) as { shell: string }
      expect(saved.shell).toBe("powershell")
      expect(get({ own: true })).toEqual(saved)
      expect(get({ own: false })).toEqual(defaultPersonalSettings)
    } finally {
      await rm(folder, { recursive: true, force: true })
    }
  })
})

describe("phone notices", () => {
  it("posts to ntfy with an encoded title, and to Discord as JSON", async () => {
    const { calls, fetch } = recording()
    const notice = { kind: "needs", title: "@moth demande : Été", body: "Une question" } as const
    expect(await sendPhone({ kind: "ntfy", url: "https://ntfy.sh/t" }, notice, fetch)).toEqual({
      ok: true,
    })
    const headers = calls[0]!.init.headers as Record<string, string>
    expect(calls[0]!.url).toBe("https://ntfy.sh/t")
    expect(headers.Title).toBe(`=?UTF-8?B?${Buffer.from(notice.title).toString("base64")}?=`)
    expect(headers.Priority).toBe("high")
    expect(calls[0]!.init.body).toBe("Une question")
    await sendPhone({ kind: "discord", url: "https://discord.com/api/webhooks/1/a" }, notice, fetch)
    expect(JSON.parse(calls[1]!.init.body as string)).toMatchObject({
      content: "**@moth demande : Été**\nUne question",
      allowed_mentions: { parse: [] },
    })
  })

  it("says why a service refused", async () => {
    const result = await sendPhone(
      { kind: "ntfy", url: "https://ntfy.sh/t" },
      { kind: "finished", title: "t", body: "" },
      recording(403).fetch,
    )
    expect(result).toEqual({ ok: false, reason: "Le service a répondu 403." })
  })

  it("takes only a notice of a known kind with a title", () => {
    expect(phoneNoticeOf({ kind: "needs", title: "t", body: "b" })).toEqual({
      kind: "needs",
      title: "t",
      body: "b",
    })
    expect(phoneNoticeOf({ kind: "test", title: "t", body: "b" })).toBeUndefined()
    expect(phoneNoticeOf({ kind: "needs", title: " ", body: "b" })).toBeUndefined()
    expect(phoneNoticeOf("needs")).toBeUndefined()
  })

  it("sends the page's notices only from its window, to the kept address, for the kinds wanted", async () => {
    const folder = await mkdtemp(join(tmpdir(), "novadeck-personal-phone-"))
    try {
      const personal = keepPersonal(join(folder, "personal.json"))
      await personal.change({ phone: { address: "my-topic", finished: false } })
      const { calls, fetch } = recording()
      const handler = registered(personal, fetch)
      const send = handler(phoneNoticeChannel)
      send({ own: false }, { kind: "needs", title: "t", body: "" })
      send({ own: true }, { kind: "finished", title: "t", body: "" })
      send({ own: true }, { kind: "needs", title: "t", body: "" })
      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(calls.map(({ url }) => url)).toEqual(["https://ntfy.sh/my-topic"])
      const test = handler(testPhoneChannel)
      expect(await test({ own: false }, "my-topic")).toEqual({
        ok: false,
        reason: "Pas permis d'ici.",
      })
      expect(await test({ own: true }, "not a topic!")).toMatchObject({ ok: false })
      expect(await test({ own: true }, "my-topic")).toEqual({ ok: true })
    } finally {
      await rm(folder, { recursive: true, force: true })
    }
  })
})
