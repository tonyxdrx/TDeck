import type { PersonalSettings } from "@novadeck/protocol/bridge"

/**
 * This personal build's own settings, kept by the main process in `personal.json` in the
 * data folder: the shell new terminals start on Windows, and where phone notices go. The
 * runner reads the shell, the page shows both in Preferences.
 */

export type { PersonalSettings }
export type PersonalShell = PersonalSettings["shell"]

/** The shells a person can choose, on Windows; `default` keeps the system's (COMSPEC). */
export const personalShells: readonly PersonalShell[] = ["default", "powershell", "pwsh"]

/** The program a shell choice starts, or undefined for the system's own. */
export const personalShellProgram = (shell: PersonalShell): string | undefined =>
  shell === "powershell" ? "powershell.exe" : shell === "pwsh" ? "pwsh.exe" : undefined

export const defaultPersonalSettings: PersonalSettings = {
  shell: "default",
  phone: { address: "", needs: true, finished: true },
}

/** The longest phone address kept. */
export const maxPhoneAddress = 512

const record = (value: unknown): Record<string, unknown> | undefined =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined

const controlIn = (text: string): boolean =>
  Array.from(text).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)

const shellOf = (value: unknown, fallback: PersonalShell): PersonalShell =>
  personalShells.find((shell) => shell === value) ?? fallback

const addressOf = (value: unknown, fallback: string): string =>
  typeof value === "string" && value.length <= maxPhoneAddress && !controlIn(value)
    ? value.trim()
    : fallback

const switchOf = (value: unknown, fallback: boolean): boolean =>
  typeof value === "boolean" ? value : fallback

/**
 * The settings a value holds, each field checked on its own: one that is missing or not
 * valid keeps `base`'s, so a file from an older build, or a change of one field, still
 * reads whole.
 */
export const personalSettingsOf = (
  value: unknown,
  base: PersonalSettings = defaultPersonalSettings,
): PersonalSettings => {
  const saved = record(value) ?? {}
  const phone = record(saved.phone) ?? {}
  return {
    shell: shellOf(saved.shell, base.shell),
    phone: {
      address: addressOf(phone.address, base.phone.address),
      needs: switchOf(phone.needs, base.phone.needs),
      finished: switchOf(phone.finished, base.phone.finished),
    },
  }
}
