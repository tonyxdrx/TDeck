import { render as renderNode } from "@novadeck/test-kit/render"
import { createElement, type ReactNode } from "react"
import { describe, expect, it } from "vitest"

import { agent, creature } from "./creatures"
import { createIso } from "./iso"
import { icon, label } from "./label"

const renderToStaticMarkup = (node: ReactNode) => {
  const view = renderNode(createElement("svg", null, node))
  const markup = view.container.firstElementChild!.innerHTML
  view.unmount()
  return markup
}
import { CREATURE_COLOR, STATE } from "./palette"
import { PLANCHE_MODELS, buildPlancheCreatures, buildPlancheTilt } from "./planche-creatures"

describe("creature()", () => {
  it.each(PLANCHE_MODELS)(
    "renders %s with translate(cx cy) and cr-body/cr-head/cr-eyes",
    (model) => {
      const markup = renderToStaticMarkup(creature(model, 120, 240, null))
      expect(markup).toContain('transform="translate(120 240)"')
      expect(markup).toContain('class="cr-body"')
      expect(markup).toContain('class="cr-head"')
      expect(markup).toContain('class="cr-eyes"')
      expect(markup).toContain('class="cr-look"')
      expect(markup).toContain('class="cr-gesture"')
    },
  )

  it("falls back to Ollama gray for unknown model", () => {
    const markup = renderToStaticMarkup(creature("UnknownModel", 50, 80, null))
    expect(markup).toContain(CREATURE_COLOR.Ollama)
    expect(markup).toContain('class="cr-body"')
    expect(markup).toContain('class="cr-head"')
    expect(markup).toContain('class="cr-eyes"')
  })

  it("applies -12 deg neck rotation for tilt pose", () => {
    const markup = renderToStaticMarkup(creature("Claude", 10, 20, "tilt"))
    expect(markup).toContain('transform="rotate(-12 0 -22)"')
  })

  it("renders sweat drop for headhand pose on dog, alien, and penguin", () => {
    for (const model of ["Claude", "Antigravity", "DeepSeek"] as const) {
      const markup = renderToStaticMarkup(creature(model, 0, 0, "headhand"))
      expect(markup).toContain("#7DD3FC")
    }
  })
})

describe("agent(), label(), and icon()", () => {
  it.each(Object.keys(STATE) as Array<keyof typeof STATE>)("renders icon(%s)", (state) => {
    const markup = renderToStaticMarkup(icon(state, 10, 20, 0.85))
    expect(markup.length).toBeGreaterThan(10)
  })

  it("places agent ring + creature in items with key=x+y-0.05 and label in over", () => {
    const s = createIso()
    agent(s, 3, 4, "pike", "Claude", "travaille", { task: "Lot 4" })
    expect(s.items).toHaveLength(1)
    expect(s.items[0]!.key).toBeCloseTo(6.95, 5)
    expect(s.items[0]!.bb).toEqual([2.85, 3.85, 3.15, 4.15])
    expect(s.over).toHaveLength(1)
    const rendered = renderToStaticMarkup(s.render())
    expect(rendered).toContain("pike")
    expect(rendered).toContain("Lot 4")
    expect(rendered).toContain(STATE.travaille.color)
  })

  it("draws leader line when label is offset", () => {
    const s = createIso()
    label(s, "lumen", "attend", 100, 100, { ldx: 12, ldy: -8, dark: true })
    const rendered = renderToStaticMarkup(s.render())
    expect(rendered).toContain("<path")
    expect(rendered).toContain("lumen")
  })

  it("gives live agents stable blink delays and state-specific animation targets", () => {
    const render = (state: keyof typeof STATE): string => {
      const s = createIso()
      agent(s, 3, 4, "pike", "Claude", state, { id: "terminal-1" })
      return renderToStaticMarkup(s.render())
    }
    const working = render("travaille")
    expect(working).toContain('class="st-travaille"')
    expect(working).toContain('class="cr-arm cr-arm-left"')
    const delay = working.match(/--blink-delay:\s*([\d.]+)s/)?.[1]
    expect(Number(delay)).toBeGreaterThanOrEqual(3)
    expect(Number(delay)).toBeLessThanOrEqual(6)
    expect(render("repos")).toContain(`--blink-delay: ${delay}s`)
    expect(render("attend")).toContain('class="cr-question"')
    expect(render("bloque")).toContain('class="cr-ring"')
    expect(render("fini")).toContain('class="cr-check"')
  })
  it("derives stable, distinct gesture timings from agent ids", () => {
    const timing = (id: string) => {
      const s = createIso()
      agent(s, 1, 1, id, "Codex", "repos", { id })
      return renderToStaticMarkup(s.render()).match(/--gesture-duration:\s*([\d.]+)s/)?.[1]
    }
    expect(timing("agent-1")).toBe(timing("agent-1"))
    expect(timing("agent-1")).not.toBe(timing("agent-2"))
    expect(Number(timing("agent-1"))).toBeGreaterThanOrEqual(6)
    expect(Number(timing("agent-1"))).toBeLessThanOrEqual(14)
  })
})

describe("buildPlancheCreatures & buildPlancheTilt", () => {
  it("renders all 8 models in light and dark themes", () => {
    for (const dark of [false, true]) {
      const svg = renderToStaticMarkup(buildPlancheCreatures(dark).render())
      expect(svg).toContain('width="1280"')
      for (const model of PLANCHE_MODELS) {
        expect(svg).toContain(`>${model}<`)
      }
    }
  })

  it("renders tilt board with all 8 models", () => {
    const svg = renderToStaticMarkup(buildPlancheTilt(false).render())
    expect(svg).toContain('width="1280"')
    expect(svg).toContain("rotate(-12 0 -22)")
  })
})
