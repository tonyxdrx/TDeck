import { render } from "@novadeck/test-kit/render"
import { createElement, type ReactNode } from "react"
import { describe, expect, it } from "vitest"

const renderToStaticMarkup = (node: ReactNode) => {
  const view = render(createElement("svg", null, node))
  const markup = view.container.firstElementChild!.innerHTML
  view.unmount()
  return markup
}

import {
  aquarium,
  arcade,
  beanbag,
  coffeeMachine,
  cups,
  frame,
  fridge,
  gardenSky,
  lamp,
  rug,
  server,
  shelf,
  stringLights,
} from "./decor"
import {
  bubble,
  chair,
  desk,
  FLOWER_CLUSTERS,
  flowers,
  plant,
  room,
  sign,
  tree,
  wframe,
} from "./furniture"
import { createIso } from "./iso"
import { DECOR, ROOM, STATE, THEME } from "./palette"
import { buildPlancheDecor } from "./planche-decor"

describe("furniture sort keys and flowers", () => {
  it("uses exact desk and chair sort keys", () => {
    const iso = createIso()
    chair(iso, 2.25, 1.4, false, "#6D28D9")
    desk(iso, 1.6, 1.4, false, STATE.travaille.color, 1.3)

    expect(iso.items[0]?.key).toBeCloseTo(2.25 + 1.4 - 0.3, 10)
    expect(iso.items[1]?.key).toBeCloseTo(2.25 + 1.4 - 0.3 + 0.01, 10)
    expect(iso.items[4]?.key).toBeCloseTo(1.6 + 1.3 + 1.4 + 0.94 + 0.01, 10)
    expect(iso.items[5]?.key).toBeCloseTo(1.6 + 1.3 + 1.4 + 0.96, 10)
  })

  it("places fixed flower clusters without random", () => {
    const iso = createIso()
    flowers(iso, 0.6, 10.6)
    flowers(iso, 3.8, 15.6)

    expect(FLOWER_CLUSTERS["0.6,10.6"]).toHaveLength(14)
    expect(FLOWER_CLUSTERS["3.8,15.6"]).toHaveLength(12)
    expect(iso.base).toHaveLength(26)
  })

  it("renders planche-decor in light and dark themes with glow in dark", () => {
    const lightSvg = renderToStaticMarkup(
      createElement("svg", { viewBox: "0 0 1280 700" }, buildPlancheDecor(false).render()),
    )
    const darkSvg = renderToStaticMarkup(
      createElement("svg", { viewBox: "0 0 1280 700" }, buildPlancheDecor(true).render()),
    )

    expect(lightSvg).toContain("PLANCHE DÉCOR")
    expect(lightSvg).not.toContain('fill="url(#glow)"')
    expect(darkSvg).toContain('fill="url(#glow)"')
  })

  it("renders all decor and furniture helpers cleanly", () => {
    const iso = createIso()
    room(iso, 0, 0, 5, 4, THEME.light.rech, ROOM.rech.wall, {
      frontDoors: [[1.5, 2.5]],
      rightDoors: [[1.5, 2.5]],
    })
    wframe(iso, 0.5, 0.09, 1.5, 0.09, 0.5, 0.6, "#FFFFFF", "#34D399")
    tree(iso, 1, 1, 1, false)
    plant(iso, 2, 2, 1, false)
    bubble(iso, 2, 2, "?", "#D97706")
    sign(iso, 2, 3, "TEST", "#7C3AED")
    shelf(iso, 1, 1, false)
    rug(iso, 1, 1, 2, 2, "#C4B5FD", "#7C3AED")
    frame(iso, 1, 0.5, 1, 0.5, "#FFFFFF", "y", "#34D399")
    lamp(iso, 2, 2, true)
    beanbag(iso, 2, 2, "#F472B6")
    server(iso, 2, 2, false)
    aquarium(iso, 2, 2)
    arcade(iso, 2, 2)
    fridge(iso, 2, 2)
    cups(iso, 2, 2, 0.5)
    coffeeMachine(iso, 7.5, 10.8, 0.55)
    gardenSky(iso, false)
    stringLights(iso, 1, 3, 2, 1)

    const markup = renderToStaticMarkup(iso.render())
    expect(markup.length).toBeGreaterThan(1000)
    expect(markup).toContain("decor-bulb")
    expect(markup).toContain("decor-led")
    expect(markup).toContain("decor-fish")
    expect(markup).toContain("decor-steam")
    expect(markup).toContain("decor-foliage")
    expect(markup).toContain("decor-lamp-glow")
    expect(markup).toContain("decor-lamp-shade")
    expect(markup).toContain("decor-coffee-led")
    expect(markup).toContain("decor-cloud")
    expect(markup).toContain("decor-bird")
  })

  it("adds screen glow class only in dark theme and code lines only when lit", () => {
    const lightIso = createIso()
    desk(lightIso, 1, 1, false)
    const lightMarkup = renderToStaticMarkup(lightIso.render())
    expect(lightMarkup).not.toContain("decor-screen-glow")
    expect(lightMarkup).toContain("decor-screen-code")

    const darkIso = createIso()
    desk(darkIso, 1, 1, true)
    expect(renderToStaticMarkup(darkIso.render())).toContain("decor-screen-glow")

    const offIso = createIso()
    desk(offIso, 1, 1, false, DECOR.laptopBaseLight)
    expect(renderToStaticMarkup(offIso.render())).not.toContain("decor-screen-code")
  })

  it("animates empty chairs and flowers without breaking static opacity=0 rule", () => {
    const iso = createIso()
    chair(iso, 1, 1, false, DECOR.chairEmpty)
    flowers(iso, 0.6, 10.6)
    coffeeMachine(iso)
    gardenSky(iso, true)

    const markup = renderToStaticMarkup(iso.render())
    expect(markup).toContain("decor-chair-empty")
    expect(markup).toContain("decor-flower")
    expect(markup).toContain('opacity="0"')
  })
})
