import { MURMUR_NAME } from "../addons/murmur"
import type { TitleSource } from "../types"
import { handleText } from "./handle"

// Whether two say the name is from the same one.
export const sameTitleSource = (a: TitleSource | undefined, b: TitleSource | undefined): boolean =>
  a?.kind === b?.kind && (a?.kind !== "agent" || (b?.kind === "agent" && a.by === b.by))

// Who a terminal's name is from, as its tab's tooltip says it.
export const titleSourceText = (source: TitleSource): string => {
  switch (source.kind) {
    case "person":
      return "Nommé par toi"
    case "agent":
      return `Nommé par l'agent dans ${handleText(source.by)}`
    case "murmur":
      return `Nommé par ${MURMUR_NAME}`
    case "default":
      return "Nom par défaut"
  }
}
