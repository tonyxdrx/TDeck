import { afterEach } from "vitest"

import { describe, expect, it } from "../test"
import { preferencesStorageKey, readPreferences, writePreferences } from "./preferences-storage"

afterEach(() => localStorage.removeItem(preferencesStorageKey))

const save = (theme: unknown): void =>
  localStorage.setItem(
    preferencesStorageKey,
    JSON.stringify({ appearance: { theme, scheme: "dark" } }),
  )

describe("readPreferences", () => {
  it("enables auto theme for a new profile", () => {
    expect(readPreferences().appearance.followView).toBe(true)
  })

  it("keeps an existing profile's theme fixed when followView is absent", () => {
    save("phosphor-amber")

    expect(readPreferences().appearance).toEqual({
      theme: "phosphor-amber",
      scheme: "dark",
      followView: false,
    })
  })

  it.each([true, false])("keeps an explicit followView of %s through a save", (followView) => {
    const preferences = readPreferences()
    writePreferences({ ...preferences, appearance: { ...preferences.appearance, followView } })

    expect(readPreferences().appearance.followView).toBe(followView)
  })

  it("keeps the id of a theme the app does not know through a read and a save", () => {
    save("ember")

    writePreferences({ ...readPreferences(), fontSize: 15 })

    const saved = JSON.parse(localStorage.getItem(preferencesStorageKey)!)
    expect(saved.appearance).toEqual({ theme: "ember", scheme: "dark", followView: false })
    expect(readPreferences().appearance.theme).toBe("ember")
  })

  it("gives a malformed theme id the default theme", () => {
    for (const theme of ["Ember", "ember!", "", 3, null]) {
      save(theme)

      expect(readPreferences().appearance).toEqual({
        theme: "coolant",
        scheme: "dark",
        followView: false,
      })
    }
  })

  it("reads the sound setting, and keeps a volume within 0 and 1", () => {
    expect(readPreferences()).toMatchObject({ sound: true, soundVolume: 0.6 })
    for (const [saved, volume] of [
      [0.25, 0.25],
      [3, 1],
      [-1, 0],
      ["loud", 0.6],
      [null, 0.6],
    ] as const) {
      localStorage.setItem(
        preferencesStorageKey,
        JSON.stringify({ sound: false, soundVolume: saved }),
      )

      expect(readPreferences()).toMatchObject({ sound: false, soundVolume: volume })
    }
  })

  it("follows the theme's sound unless a sound the app has is saved", () => {
    expect(readPreferences().soundChoice).toBe("theme")
    for (const [saved, choice] of [
      ["beam", "beam"],
      ["theme", "theme"],
      ["removed", "theme"],
      [3, "theme"],
      [null, "theme"],
    ] as const) {
      localStorage.setItem(preferencesStorageKey, JSON.stringify({ soundChoice: saved }))

      expect(readPreferences().soundChoice).toBe(choice)
    }
  })

  it("keeps agent avatars off unless they were switched on", () => {
    expect(readPreferences().agentAvatars).toBe(false)
    localStorage.setItem(preferencesStorageKey, JSON.stringify({ agentAvatars: "yes" }))
    expect(readPreferences().agentAvatars).toBe(false)
    localStorage.setItem(preferencesStorageKey, JSON.stringify({ agentAvatars: true }))
    expect(readPreferences().agentAvatars).toBe(true)
  })

  it("keeps greetingName absent by default, tolerates invalid values, trims and caps at 40 chars", () => {
    expect(readPreferences().greetingName).toBeUndefined()
    save("coolant")
    expect(readPreferences().greetingName).toBeUndefined()
    localStorage.setItem(preferencesStorageKey, JSON.stringify({ greetingName: 42 }))
    expect(readPreferences().greetingName).toBeUndefined()
    localStorage.setItem(preferencesStorageKey, JSON.stringify({ greetingName: "   " }))
    expect(readPreferences().greetingName).toBeUndefined()

    const long = "  " + "A".repeat(45) + "  "
    localStorage.setItem(preferencesStorageKey, JSON.stringify({ greetingName: long }))
    expect(readPreferences().greetingName).toBe("A".repeat(40))

    writePreferences({ ...readPreferences(), greetingName: "  Tony  " })
    expect(readPreferences().greetingName).toBe("Tony")
  })

  it("keeps dailyTokenBudget and pinnedSkills absent by default and reads them tolerantly", () => {
    expect(readPreferences().dailyTokenBudget).toBeUndefined()
    expect(readPreferences().pinnedSkills).toBeUndefined()

    localStorage.setItem(
      preferencesStorageKey,
      JSON.stringify({
        dailyTokenBudget: -5,
        pinnedSkills: ["  ponytail ", 42, "", "  ", "review"],
      }),
    )
    const tolerant = readPreferences()
    expect(tolerant.dailyTokenBudget).toBeUndefined()
    expect(tolerant.pinnedSkills).toEqual(["ponytail", "review"])

    writePreferences({
      ...readPreferences(),
      dailyTokenBudget: 1_000_000,
      pinnedSkills: ["ponytail", "review"],
    })
    const roundTrip = readPreferences()
    expect(roundTrip.dailyTokenBudget).toBe(1_000_000)
    expect(roundTrip.pinnedSkills).toEqual(["ponytail", "review"])
  })

  it("keeps custom autoReplyCommands through a save", () => {
    const preferences = readPreferences()
    writePreferences({ ...preferences, autoReplyCommands: ["pnpm test", "git status"] })
    expect(readPreferences().autoReplyCommands).toEqual(["pnpm test", "git status"])
  })
})
