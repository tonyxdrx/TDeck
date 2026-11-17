import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import type { IpcMain } from "electron"

import { personalSettingsChannel, setPersonalSettingsChannel } from "../bridge.js"
import { defaultPersonalSettings } from "../personal.js"
import { describe, expect, it } from "../test.js"
import { keepPersonal, registerPersonalIpc } from "./personal.js"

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
      const handlers = new Map<string, (...args: unknown[]) => unknown>()
      const ipc: Pick<IpcMain, "handle"> = {
        handle: (channel, listener) => {
          handlers.set(channel, listener as (...args: unknown[]) => unknown)
        },
      }
      registerPersonalIpc(ipc, {
        window: (event) => ((event as { own?: boolean }).own ? "window" : undefined),
        personal,
      })
      const get = handlers.get(personalSettingsChannel)!
      const set = handlers.get(setPersonalSettingsChannel)!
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
