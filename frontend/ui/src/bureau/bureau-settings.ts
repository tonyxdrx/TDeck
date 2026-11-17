export const bureauSpeeds = ["slow", "normal", "fast"] as const
export type BureauSpeed = (typeof bureauSpeeds)[number]

export type BureauSettings = {
  readonly enabled: boolean
  readonly speed: BureauSpeed
}

export const defaultBureauSettings: BureauSettings = {
  enabled: true,
  speed: "normal",
}

export const bureauStorageKey = "novadeck.bureau"

const isSpeed = (value: unknown): value is BureauSpeed =>
  typeof value === "string" && (bureauSpeeds as readonly string[]).includes(value)

export const bureauSettingsOf = (
  value: unknown,
  base: BureauSettings = defaultBureauSettings,
): BureauSettings => {
  const saved =
    typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {}
  return {
    enabled: typeof saved.enabled === "boolean" ? saved.enabled : base.enabled,
    speed: isSpeed(saved.speed) ? saved.speed : base.speed,
  }
}

export const readBureauSettings = (): BureauSettings => {
  try {
    const raw = localStorage.getItem(bureauStorageKey)
    return raw ? bureauSettingsOf(JSON.parse(raw)) : defaultBureauSettings
  } catch {
    return defaultBureauSettings
  }
}

export const writeBureauSettings = (settings: BureauSettings): void => {
  try {
    localStorage.setItem(bureauStorageKey, JSON.stringify(settings))
  } catch {
    /* Settings still apply in memory when storage is unavailable. */
  }
}
