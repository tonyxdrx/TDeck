import { readFileSync } from "node:fs"
import { mkdir, rename, writeFile } from "node:fs/promises"
import { dirname } from "node:path"

import { phoneTargetOf, type PhoneTarget } from "@novadeck/core/desktop/personal"
import type { PhoneNotice, PhoneTestResult } from "@novadeck/protocol/bridge"
import type { IpcMain } from "electron"

import {
  personalSettingsChannel,
  phoneNoticeChannel,
  setPersonalSettingsChannel,
  testPhoneChannel,
} from "../bridge.js"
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

const maxPhoneText = 1000

/** The phone notice a value from the page holds, or undefined for one that breaks the rules. */
export const phoneNoticeOf = (value: unknown): PhoneNotice | undefined => {
  if (typeof value !== "object" || value === null) return undefined
  const { kind, title, body } = value as Record<string, unknown>
  if (kind !== "needs" && kind !== "finished") return undefined
  if (typeof title !== "string" || typeof body !== "string" || !title.trim()) return undefined
  return { kind, title: title.slice(0, maxPhoneText), body: body.slice(0, maxPhoneText) }
}

// An HTTP header holds ASCII alone; ntfy reads other text encoded as RFC 2047 says.
const headerText = (text: string): string =>
  /^[\x20-\x7e]*$/.test(text) ? text : `=?UTF-8?B?${Buffer.from(text, "utf8").toString("base64")}?=`

const sendTimeoutMs = 10_000

/** Sends `notice` to `target`, ntfy or a Discord webhook, and says whether the service took it. */
export const sendPhone = async (
  target: PhoneTarget,
  notice: {
    readonly kind: PhoneNotice["kind"] | "test"
    readonly title: string
    readonly body: string
  },
  fetch: typeof globalThis.fetch,
): Promise<PhoneTestResult> => {
  const signal = AbortSignal.timeout(sendTimeoutMs)
  try {
    const response =
      target.kind === "ntfy"
        ? await fetch(target.url, {
            method: "POST",
            headers: {
              Title: headerText(notice.title),
              Tags:
                notice.kind === "needs"
                  ? "raising_hand"
                  : notice.kind === "finished"
                    ? "white_check_mark"
                    : "bell",
              Priority: notice.kind === "needs" ? "high" : "default",
            },
            body: notice.body || notice.title,
            signal,
          })
        : await fetch(target.url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              username: "Novadeck",
              content: `**${notice.title}**${notice.body ? `\n${notice.body}` : ""}`.slice(0, 2000),
              allowed_mentions: { parse: [] },
            }),
            signal,
          })
    return response.ok
      ? { ok: true }
      : { ok: false, reason: `Le service a répondu ${response.status}.` }
  } catch (error) {
    return {
      ok: false,
      reason:
        error instanceof Error && error.name === "TimeoutError"
          ? "Pas de réponse du service après 10 secondes."
          : "Le service n'a pas pu être joint.",
    }
  }
}

/**
 * Answers the page's personal settings, and changes them; sends a test notice to an address,
 * and the page's phone notices where the settings want them. `window` names the window of a
 * request from the app's own page, or undefined for any other sender, which reads the
 * defaults and changes and sends nothing.
 */
export const registerPersonalIpc = <Window>(
  ipc: Pick<IpcMain, "handle" | "on">,
  {
    window,
    personal,
    fetch,
    log,
  }: {
    readonly window: (event: Parameters<Parameters<IpcMain["handle"]>[1]>[0]) => Window | undefined
    readonly personal: ReturnType<typeof keepPersonal>
    readonly fetch: typeof globalThis.fetch
    readonly log: (message: string) => void
  },
): void => {
  ipc.handle(personalSettingsChannel, (event) =>
    window(event) === undefined ? defaultPersonalSettings : personal.current(),
  )
  ipc.handle(setPersonalSettingsChannel, (event, change: unknown) =>
    window(event) === undefined ? personal.current() : personal.change(change),
  )
  ipc.handle(testPhoneChannel, async (event, address: unknown): Promise<PhoneTestResult> => {
    if (window(event) === undefined) return { ok: false, reason: "Pas permis d'ici." }
    const target = typeof address === "string" ? phoneTargetOf(address) : undefined
    if (!target)
      return {
        ok: false,
        reason: "Adresse non reconnue : un sujet ntfy, une URL ntfy ou un webhook Discord.",
      }
    return sendPhone(
      target,
      {
        kind: "test",
        title: "Novadeck",
        body: "Test réussi : les notifications de tes agents arriveront ici.",
      },
      fetch,
    )
  })
  ipc.on(phoneNoticeChannel, (event, value: unknown) => {
    if (window(event) === undefined) return
    const notice = phoneNoticeOf(value)
    if (!notice) return
    const { phone } = personal.current()
    if (notice.kind === "needs" ? !phone.needs : !phone.finished) return
    const target = phoneTargetOf(phone.address)
    if (!target) return
    void sendPhone(target, notice, fetch).then((result) => {
      if (!result.ok) log(`Phone notice not sent: ${result.reason}`)
    })
  })
}
