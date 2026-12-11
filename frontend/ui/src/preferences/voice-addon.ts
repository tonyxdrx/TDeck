import type { VoiceState } from "@novadeck/core/addons/voice"

// What the voice input card says, as plain functions of the addon's state.

export const languages = [
  { label: "Détection auto", value: "auto" },
  { label: "Anglais", value: "en" },
  { label: "Polonais", value: "pl" },
  { label: "Allemand", value: "de" },
  { label: "Français", value: "fr" },
  { label: "Espagnol", value: "es" },
  { label: "Italien", value: "it" },
  { label: "Portugais", value: "pt" },
  { label: "Néerlandais", value: "nl" },
  { label: "Ukrainien", value: "uk" },
  { label: "Russe", value: "ru" },
  { label: "Tchèque", value: "cs" },
  { label: "Suédois", value: "sv" },
  { label: "Turc", value: "tr" },
  { label: "Japonais", value: "ja" },
  { label: "Chinois", value: "zh" },
  { label: "Coréen", value: "ko" },
  { label: "Hindi", value: "hi" },
  { label: "Arabe", value: "ar" },
]

// Whether voice input is set up: its model is installed and passed its check. Otherwise
// Addons offers the install, whatever is on disk.
export const voiceSetUp = (state: VoiceState): boolean =>
  state.installed.includes(state.model) && state.check !== null

// What an uninstall frees: the engine, where it is on disk, and every model there (each
// size with the speech-detection model, which a second model counts once more).
export const installedSize = (state: VoiceState): number =>
  (state.engineInstalled ? state.sizes.engine : 0) +
  state.installed.reduce((sum, model) => sum + state.sizes[model], 0)

// Whether anything of voice input is on disk, which an uninstall frees whatever its check said.
export const voiceOnDisk = (state: VoiceState): boolean =>
  state.engineInstalled || state.installed.length > 0

export const checkText = ({ milliseconds }: NonNullable<VoiceState["check"]>): string =>
  `Vérifié : un extrait test a pris ${(milliseconds / 1000).toFixed(1)} s.`
