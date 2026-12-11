import { beforeEach } from "vitest"

import { describe, expect, it } from "../test"
import {
  bureauSettingsOf,
  bureauStorageKey,
  defaultBureauSettings,
  readBureauSettings,
  writeBureauSettings,
} from "./bureau-settings"

describe("bureau settings", () => {
  beforeEach(() => {
    localStorage.removeItem(bureauStorageKey)
  })

  it("returns defaults when storage is empty or malformed", () => {
    expect(readBureauSettings()).toEqual(defaultBureauSettings)
    localStorage.setItem(bureauStorageKey, "{bad json")
    expect(readBureauSettings()).toEqual(defaultBureauSettings)
  })

  it("validates fields individually and persists changes", () => {
    expect(bureauSettingsOf({ enabled: false, speed: "bogus" })).toEqual({
      enabled: false,
      speed: "normal",
    })
    writeBureauSettings({ enabled: true, speed: "fast" })
    expect(readBureauSettings()).toEqual({ enabled: true, speed: "fast" })
  })

  it.each(["slow", "normal", "fast"])(
    "keeps a saved speed of %s when toggling the Bureau",
    (speed) => {
      localStorage.setItem(bureauStorageKey, JSON.stringify({ enabled: true, speed }))
      const saved = readBureauSettings()
      expect(saved.speed).toBe(speed)
      writeBureauSettings({ ...saved, enabled: false })
      expect(readBureauSettings()).toEqual({ enabled: false, speed })
    },
  )
})
