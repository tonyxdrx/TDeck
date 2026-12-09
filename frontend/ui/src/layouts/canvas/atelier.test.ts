// @vitest-environment node

import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "../../test"

const read = (file: string): string => readFileSync(join(process.cwd(), "src", file), "utf8")

describe("Canvas Atelier style", () => {
  it("styles canvas viewport, pastel headers, floating nodes, dashed wires and zoom pill", () => {
    const css = read("layouts/canvas/canvas.css")
    expect(css).toContain(':root[data-theme="atelier"] .canvas-viewport')
    expect(css).toContain(':root[data-theme="atelier"] .canvas-node .terminal-header')
    expect(css).toContain(':root[data-theme="atelier"] .canvas-node > .terminal-visibility')
    expect(css).toContain(':root[data-theme="atelier"] .canvas-team-wire-line')
    expect(css).toContain(".canvas-zoom")
  })

  it("includes bottom-left zoom controls in Canvas.tsx", () => {
    const tsx = read("layouts/canvas/Canvas.tsx")
    expect(tsx).toContain("canvas-zoom")
    expect(tsx).toContain("data-page-hidden")
  })
})
