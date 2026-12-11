// The sections of Preferences, in the order its tabs show them.
export const preferencesTabs = [
  { id: "agents", label: "Agents" },
  { id: "appearance", label: "Apparence" },
  { id: "general", label: "Général" },
  { id: "addons", label: "Extensions" },
  { id: "personal", label: "Perso" },
  { id: "shortcuts", label: "Raccourcis" },
  { id: "about", label: "À propos" },
  { id: "experimental", label: "Expérimental" },
] as const
export type PreferencesTab = (typeof preferencesTabs)[number]["id"]

// Settings sit in cards on the settings ground, one row per setting (settings.css).
export const settingsCardClasses = "card settings-card overflow-hidden"
export const settingRowClasses =
  "settings-row flex min-h-13 items-center justify-between gap-6 px-4 py-3 text-body"

// What Preferences shows of the app's version: local and pull request builds carry 0.0.0,
// which names no release.
export const versionText = (version: string): string =>
  version === "0.0.0" ? "Version de développement" : version
