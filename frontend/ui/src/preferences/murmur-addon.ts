import { formatSize } from "@novadeck/core/addons/format"
import { murmurDownloadSize, type MurmurState } from "@novadeck/core/addons/murmur"

// What an installed murmur with no passed check says, beside Try again.
export const murmurUncheckedText =
  "Murmur est installé mais n'a pas encore passé son contrôle sur cet ordinateur."

// What the murmur card says, as plain functions of the addon's state.

export const murmurDescription = "Nomme tes terminaux d'après ce qu'ils font, sur cet ordinateur."

// What an install downloads: the engine and the model.
export const murmurInstallSize = ({ sizes }: MurmurState): number => sizes.engine + sizes.model

// The note under Install.
export const murmurDownloadNote = (state: MurmurState): string =>
  `Télécharge ${formatSize(murmurDownloadSize(state))} une fois, puis fonctionne hors ligne.`

// Where murmur runs, once a check has passed.
export const deviceText = ({ device }: NonNullable<MurmurState["check"]>): string =>
  `Tourne sur ${device}.`
