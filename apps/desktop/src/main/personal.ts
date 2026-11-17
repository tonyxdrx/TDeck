import { readFileSync } from "node:fs"
import { mkdir, rename, writeFile } from "node:fs/promises"
import { dirname } from "node:path"

import type { IpcMain } from "electron"

import { personalSettingsChannel, setPersonalSettingsChannel } from "../bridge.js"
import { defaultPersonalSettings, personalSettingsOf, type PersonalSettings } from "../personal.js"

/**
 * The personal settings kept in `file`. A file that is missing or broken reads as the
 * defaults, and a field that is not valid as its default. A change is checked field by field
 * over the current settings, then written one after another to a file beside `file` renamed
 * over it, so a failed write leaves the last settings whole.
 */
export const keepPersonal = (file: string) => {
  let current: PersonalSettings
  try {
    current = personalSettingsOf(JSON.parse(readFileSync(file, "utf8")))
  } catch {
    current = defaultPersonalSettings
  }
  let writing: Promise<void> = Promise.resolve()
  return {
    current: (): PersonalSettings => current,
    change: async (change: unknown): Promise<PersonalSettings> => {
      current = personalSettingsOf(change, current)
      const saved = current
      writing = writing
        .catch(() => {})
        .then(async () => {
          await mkdir(dirname(file), { recursive: true })
          const next = `${file}.next`
          await writeFile(next, `${JSON.stringify(saved, null, 2)}\n`)
          await rename(next, file)
        })
      await writing
      return saved
    },
  }
}

/**
 * Answers the page's personal settings, and changes them. `window` names the window of a
 * request from the app's own page, or undefined for any other sender, which reads the
 * defaults and changes nothing.
 */
export const registerPersonalIpc = <Window>(
  ipc: Pick<IpcMain, "handle">,
  {
    window,
    personal,
  }: {
    readonly window: (event: Parameters<Parameters<IpcMain["handle"]>[1]>[0]) => Window | undefined
    readonly personal: ReturnType<typeof keepPersonal>
  },
): void => {
  ipc.handle(personalSettingsChannel, (event) =>
    window(event) === undefined ? defaultPersonalSettings : personal.current(),
  )
  ipc.handle(setPersonalSettingsChannel, (event, change: unknown) =>
    window(event) === undefined ? personal.current() : personal.change(change),
  )
}
