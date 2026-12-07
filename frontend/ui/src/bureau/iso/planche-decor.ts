import { createElement } from "react"

import {
  aquarium,
  arcade,
  beanbag,
  cups,
  frame,
  fridge,
  lamp,
  rug,
  server,
  shelf,
  stringLights,
} from "./decor"
import { bubble, chair, desk, flowers, plant, room, sign, tree, wframe } from "./furniture"
import { createIso, type Iso } from "./iso"
import { DECOR, ROOM, STATE, THEME } from "./palette"

export const buildPlancheDecor = (dark: boolean): Iso => {
  const s = createIso()
  const T = dark ? THEME.dark : THEME.light

  s.base.push(
    createElement(
      "defs",
      null,
      createElement(
        "radialGradient",
        { id: "glow" },
        createElement("stop", { offset: "0", stopColor: DECOR.frameGold, stopOpacity: "0.55" }),
        createElement("stop", { offset: "1", stopColor: DECOR.frameGold, stopOpacity: "0" }),
      ),
    ),
  )

  // Sol de présentation
  s.floor(0, 0, 24, 16, T.corr, DECOR.floorStroke)

  // Pièce + cadres + guirlande
  room(s, 0.5, 0.5, 6, 4.5, T.rech, ROOM.rech.wall, { frontDoors: [[2.5, 4.0]] })
  wframe(s, 1.2, 0.59, 2.4, 0.59, 0.5, 0.6, DECOR.frameGold, DECOR.flowerPink)
  frame(s, 3.2, 0.5, 1.4, 0.6, THEME.light.wall, "x", ROOM.reun.wall)
  stringLights(s, 0.8, 6.2, 5.0, 1.1)

  // Bureau + chaise + bulle + plante
  chair(s, 2.25, 2.2, dark, DECOR.chairRech)
  desk(s, 1.6, 2.2, dark, STATE.travaille.color, 1.3, T.wood)
  bubble(s, 2.25, 2.2, "?", STATE.attend.color)
  plant(s, 5.6, 1.2, 1.1, dark)

  // Mobilier genF
  rug(s, 8.0, 1.2, 4.2, 2.6, dark ? DECOR.rugRechDark : DECOR.rugRechLight, ROOM.rech.sign)
  shelf(s, 8.2, 0.6, dark)
  lamp(s, 10.6, 1.8, dark)
  beanbag(s, 11.6, 3.0, DECOR.flowerPink)
  server(s, 13.5, 1.2, dark)
  aquarium(s, 15.2, 1.2)
  arcade(s, 17.5, 1.2)
  fridge(s, 19.2, 1.2)
  cups(s, 20.6, 1.5, 0.55)

  // Jardin : arbre + fleurs + panneau
  tree(s, 2.0, 8.0, 1.2, dark)
  flowers(s, 0.6, 10.6)
  sign(s, 12.0, 12.0, "PLANCHE DÉCOR", ROOM.rech.sign, dark ? "sombre" : "clair")

  return s
}
