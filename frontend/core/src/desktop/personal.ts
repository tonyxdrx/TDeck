// This personal build's own settings, as the page reads and changes them. The core can't
// import the protocol's wire contracts, so this mirrors its `PersonalSettings`, which
// frontend/runner-adapter/src/desktop/app.test.ts checks it fits.

export const personalShells = ["default", "powershell", "pwsh"] as const
export type PersonalShell = (typeof personalShells)[number]

export type PersonalSettings = {
  readonly shell: PersonalShell
  readonly phone: {
    readonly address: string
    readonly needs: boolean
    readonly finished: boolean
  }
}

export type PersonalChange = {
  readonly shell?: PersonalShell
  readonly phone?: {
    readonly address?: string
    readonly needs?: boolean
    readonly finished?: boolean
  }
}

export const defaultPersonalSettings: PersonalSettings = {
  shell: "default",
  phone: { address: "", needs: true, finished: true },
}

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

// The settings a value holds, each field checked on its own over `base`.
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

const discordWebhook =
  /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+\/?$/
const ntfyTopic = /^[A-Za-z0-9_-]{1,64}$/

// A notice for the phone, as the desktop app's `PhoneNotice`: an agent needs the person, or finished.
export type PhoneNotice = {
  readonly kind: "needs" | "finished"
  readonly title: string
  readonly body: string
}

// Whether a test phone notice went through, as the desktop app's `PhoneTestResult`.
export type PhoneTestResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: string }

export type PhoneTarget = {
  readonly kind: "ntfy" | "discord"
  readonly url: string
}

// Where a phone address points, when it is an ntfy topic, an http(s) ntfy topic URL or a
// Discord webhook; undefined otherwise.
export const phoneTargetOf = (address: string): PhoneTarget | undefined => {
  const trimmed = address.trim()
  if (!trimmed) return undefined
  if (discordWebhook.test(trimmed)) return { kind: "discord", url: trimmed }
  if (ntfyTopic.test(trimmed)) return { kind: "ntfy", url: `https://ntfy.sh/${trimmed}` }
  try {
    const parsed = new URL(trimmed)
    const topic = parsed.pathname.replace(/^\/+|\/+$/g, "")
    if ((parsed.protocol === "https:" || parsed.protocol === "http:") && ntfyTopic.test(topic)) {
      return { kind: "ntfy", url: `${parsed.origin}/${topic}` }
    }
  } catch {
    return undefined
  }
  return undefined
}
