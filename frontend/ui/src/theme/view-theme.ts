import type { PreferencesValue, Screen, ViewMode } from "@novadeck/core/types"

import type { ThemeId } from "./themes"

export type ViewKey = ViewMode | Exclude<Screen, "workspace">

export const themeOfView: Readonly<Record<ViewKey, ThemeId>> = {
  home: "bento",
  grid: "prisme",
  focus: "neon",
  canvas: "atelier",
  quotas: "aurore",
}

export const viewKeyOf = (screen: Screen, view: ViewMode): ViewKey =>
  screen === "workspace" ? view : screen

export const appearanceForView = (
  preference: PreferencesValue["appearance"],
  screen: Screen,
  view: ViewMode,
): PreferencesValue["appearance"] =>
  preference.followView
    ? { ...preference, theme: themeOfView[viewKeyOf(screen, view)], scheme: "system" }
    : preference
