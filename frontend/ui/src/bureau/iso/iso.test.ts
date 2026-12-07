import { render } from "@novadeck/test-kit/render"
import { createElement, type ReactNode } from "react"
import { describe, expect, it } from "vitest"

const renderToStaticMarkup = (node: ReactNode) => {
  const view = render(createElement("svg", null, node))
  const markup = view.container.firstElementChild!.innerHTML
  view.unmount()
  return markup
}

import { B, createIso, round1, shade, wallX, wallY } from "./iso"

describe("round1 (Python banker rounding)", () => {
  it.each([
    [0.25, 0.2],
    [0.35, 0.3],
    [0.75, 0.8],
    [1.25, 1.2],
    [-0.25, -0.2],
    [807.25, 807.2],
    [281.35, 281.4],
    [317.65, 317.6],
    [2.675, 2.7],
  ])("round1(%s) -> %s", (input, expected) => {
    expect(round1(input)).toBe(expected)
  })
})

describe("Iso.P (projection)", () => {
  const iso = createIso()

  it.each([
    [[0, 0, 0] as const, [548, 104]],
    [[26, 0, 0] as const, [1172, 416]],
    [[0, 9.6, 0] as const, [317.6, 219.2]],
    [[26, 17.6, 1.6] as const, [749.6, 585.6]],
    [[13.2, 2.4, 0.38] as const, [807.2, 281.3]],
  ])("P(%s) -> %s", ([x, y, z], expected) => {
    expect(iso.P(x, y, z)).toEqual(expected)
  })
})

describe("shade", () => {
  it.each([
    ["#9BE38B", 0.8, "#7cb56f"],
    ["#9BE38B", 0.65, "#64935a"],
    ["#D3C7B4", 0.85, "#b3a999"],
    ["#FF7A2F", 0.75, "#bf5b23"],
    ["#FF7A2F", 1.35, "#ffa877"],
    ["#1F4D2E", 0.8, "#183d24"],
  ])("shade(%s, %s) -> %s", (hex, factor, expected) => {
    expect(shade(hex, factor)).toBe(expected)
  })
})

describe("Iso.render (topological sort)", () => {
  it("orders 3 boxes by bbox dependency even when keys oppose it", () => {
    const iso = createIso()
    iso.floor(0, 0, 1, 1, "#ffffff")
    iso.over.push(createElement("g", { id: "over" }))
    iso.add(-1, createElement("g", { id: "fixed" }))
    iso.add(10, createElement("g", { id: "b0" }), [0, 0, 1, 1])
    iso.add(5, createElement("g", { id: "b1" }), [2, 0, 3, 1])
    iso.add(1, createElement("g", { id: "b2" }), [2, 2, 3, 3])

    const markup = renderToStaticMarkup(iso.render())
    const order = [...markup.matchAll(/id="([^"]+)"/g)].map((m) => m[1])
    expect(markup.startsWith("<polygon ")).toBe(true)
    expect(order).toEqual(["fixed", "b0", "b1", "b2", "over"])
  })

  it("breaks cycles by picking the smallest (key, index) unseen item", () => {
    const iso = createIso()
    iso.add(3, createElement("g", { id: "A" }), [5, 1, 0, 3])
    iso.add(1, createElement("g", { id: "B" }), [1, 0, 6, 2])
    iso.add(2, createElement("g", { id: "C" }), [-1, 2, 7, 0.5])

    const markup = renderToStaticMarkup(iso.render())
    const order = [...markup.matchAll(/id="([^"]+)"/g)].map((m) => m[1])
    expect(order).toEqual(["B", "C", "A"])
  })
})

describe("B, wallX, wallY", () => {
  it("renders 3 shaded faces for B and glass/solid walls", () => {
    const iso = createIso()
    B(iso, 0, 0, 0, 1, 1, 1, "#9BE38B")
    wallX(iso, 0, 2, 0, 1.5, "#FFFFFF", true)
    wallY(iso, 0, 2, 0, 1.5, "#FFFFFF", false)

    const markup = renderToStaticMarkup(iso.render())
    expect(markup.match(/<polygon /g)).toHaveLength(9)
    expect(markup).toContain('fill-opacity="0.45"')
    expect(markup).toContain('stroke="#7fb7d6"')
  })
})
