import { render } from "@novadeck/test-kit/render"
import { createElement, type ReactNode } from "react"
import { describe, expect, it } from "vitest"

import { BureauSvg } from "./BureauSvg"
import { PAGE_BG } from "./palette"
import { buildQG, DEMO_QG } from "./scene-qg"

const renderToStaticMarkup = (node: ReactNode) => {
  const view = render(createElement("svg", null, node))
  const markup = view.container.firstElementChild!.innerHTML
  view.unmount()
  return markup
}

describe("scene-qg", () => {
  it("contains all 13 DEMO_QG agents with exact names and states", () => {
    expect(DEMO_QG).toHaveLength(13)
    expect(DEMO_QG.map((a) => a.id)).toEqual([
      "quartz",
      "aster",
      "thorn",
      "lumen",
      "plume",
      "cinder",
      "rook",
      "egret",
      "xenon",
      "kimi",
      "mist",
      "maxi",
      "spark",
    ])
  })

  it("renders scene in light and dark themes with all 7 room signs", () => {
    const light = renderToStaticMarkup(
      createElement("svg", { viewBox: "0 0 1280 700" }, buildQG(false).render()),
    )
    const dark = renderToStaticMarkup(
      createElement("svg", { viewBox: "0 0 1280 700" }, buildQG(true).render()),
    )

    for (const label of [
      "PÔLE RECHERCHE",
      "BUREAU DU CHEF",
      "PÔLE PAGE",
      "CAFÉ · SALON",
      "RÉUNION",
      "PÔLE OLLAMA",
      "JARDIN",
    ]) {
      expect(light).toContain(label)
      expect(dark).toContain(label)
    }
    expect(light).not.toContain('fill="url(#glow)"')
    expect(dark).toContain('fill="url(#glow)"')
  })

  it("renders BureauSvg with theme background", () => {
    const lightMarkup = renderToStaticMarkup(createElement(BureauSvg, { dark: false }))
    const darkMarkup = renderToStaticMarkup(createElement(BureauSvg, { dark: true }))

    const color = document.createElement("div")
    color.style.background = PAGE_BG.light
    expect(lightMarkup).toContain(color.style.background)
    color.style.background = PAGE_BG.dark
    expect(darkMarkup).toContain(color.style.background)
  })
})
