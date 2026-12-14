import { tokenPricesOf } from "@novadeck/core/agents/token-prices"
import { parseExchangeRate } from "@novadeck/core/desktop/exchange-rate"
import { viewModes } from "@novadeck/core/state"
import type { PreferencesValue } from "@novadeck/core/types"

import { soundChoiceOf } from "../sounds"
import { appearancePreferenceOf, defaultPreference } from "../theme/apply"
import { themes } from "../theme/themes"

export const preferencesStorageKey = "novadeck.preferences"

export const readPreferences = (): PreferencesValue => {
  const defaults: PreferencesValue = {
    fontSize: 13,
    enabledViews: [...viewModes],
    appearance: { ...defaultPreference(themes), followView: true },
    notifyNeeds: true,
    notifyFinished: true,
    sound: true,
    soundVolume: 0.6,
    soundChoice: "theme",
    ligatures: false,
    chatView: false,
    agentAvatars: false,
  }
  let raw: string | null = null
  try {
    raw = localStorage.getItem(preferencesStorageKey)
    if (raw === null) return defaults
    const saved = JSON.parse(raw) as Partial<PreferencesValue> | null
    const tokenPrices = tokenPricesOf(saved?.tokenPrices)
    const manualExchangeRate = parseExchangeRate(saved?.manualExchangeRate)
    const greetingName =
      typeof saved?.greetingName === "string" ? saved.greetingName.trim().slice(0, 40) : ""
    const dailyTokenBudget =
      typeof saved?.dailyTokenBudget === "number" &&
      Number.isFinite(saved.dailyTokenBudget) &&
      saved.dailyTokenBudget > 0
        ? Math.round(saved.dailyTokenBudget)
        : undefined
    const pinnedSkills = Array.isArray(saved?.pinnedSkills)
      ? saved.pinnedSkills
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim())
          .filter((item) => item.length > 0)
      : []
    const autoReplyCommands = Array.isArray(saved?.autoReplyCommands)
      ? saved.autoReplyCommands
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim())
          .filter((item) => item.length > 0)
      : undefined
    const enabledViews = Array.isArray(saved?.enabledViews)
      ? viewModes.filter((mode) => saved.enabledViews!.includes(mode))
      : defaults.enabledViews
    return {
      enabledViews: enabledViews.length ? enabledViews : defaults.enabledViews,
      fontSize: [12, 13, 15].includes(saved?.fontSize ?? 0) ? saved!.fontSize! : defaults.fontSize,
      appearance: {
        ...appearancePreferenceOf(saved?.appearance, themes),
        followView: saved?.appearance?.followView === true,
      },
      notifyNeeds:
        typeof saved?.notifyNeeds === "boolean" ? saved.notifyNeeds : defaults.notifyNeeds,
      notifyFinished:
        typeof saved?.notifyFinished === "boolean" ? saved.notifyFinished : defaults.notifyFinished,
      sound: typeof saved?.sound === "boolean" ? saved.sound : defaults.sound,
      soundVolume:
        typeof saved?.soundVolume === "number" && Number.isFinite(saved.soundVolume)
          ? Math.min(1, Math.max(0, saved.soundVolume))
          : defaults.soundVolume,
      soundChoice: soundChoiceOf(saved?.soundChoice),
      ligatures: typeof saved?.ligatures === "boolean" ? saved.ligatures : defaults.ligatures,
      chatView: typeof saved?.chatView === "boolean" ? saved.chatView : defaults.chatView,
      agentAvatars:
        typeof saved?.agentAvatars === "boolean" ? saved.agentAvatars : defaults.agentAvatars,
      ...(tokenPrices.length > 0 && { tokenPrices }),
      ...(manualExchangeRate && { manualExchangeRate }),
      ...(greetingName.length > 0 && { greetingName }),
      ...(dailyTokenBudget !== undefined && { dailyTokenBudget }),
      ...(pinnedSkills.length > 0 && { pinnedSkills }),
      ...(autoReplyCommands !== undefined && { autoReplyCommands }),
    }
  } catch {
    return raw === null
      ? defaults
      : { ...defaults, appearance: { ...defaults.appearance, followView: false } }
  }
}

export const writePreferences = (preferences: PreferencesValue): void => {
  try {
    localStorage.setItem(preferencesStorageKey, JSON.stringify(preferences))
  } catch {
    /* Preferences still apply when storage is unavailable. */
  }
}
