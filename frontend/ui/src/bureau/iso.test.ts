import { describe, expect, it } from "../test"
import { bureauMetrics, bureauScale, corridorLine, linkPath, slotCenter, slotRect } from "./iso"

describe("bureau iso projection", () => {
  const bounds = { minX: -2, minY: -2, maxX: 2, maxY: 2 }

  it("computes board dimensions from bounds", () => {
    const metrics = bureauMetrics(bounds, 100, 140, 50)
    expect(metrics.width).toBe(600)
    expect(metrics.height).toBe(600)
  })

  it("scales the projected island to fill the available viewport", () => {
    const metrics = bureauMetrics(bounds)
    expect(bureauScale(600, 400, metrics)).toBeGreaterThan(0)
    expect(bureauScale(600, 400, metrics)).toBeLessThan(1)
    expect(bureauScale(4000, 4000, metrics)).toBeGreaterThan(1)
    expect(bureauScale(0, 0, metrics)).toBe(0)
  })

  it.each([
    [1536, 570],
    [1037, 583],
  ])("reserves space for upright bubbles at viewport %i × %i", (width, height) => {
    const metrics = bureauMetrics({ minX: -4, minY: -4, maxX: 4, maxY: 4 })
    const diagonal = (metrics.width + metrics.height + 64) * Math.SQRT1_2
    const scale = bureauScale(width, height, metrics)
    expect(diagonal * 0.53 * scale).toBeLessThanOrEqual(height * 0.85 - 30 + 0.001)
    expect(diagonal * scale).toBeLessThanOrEqual(width * 0.9)
  })

  it("maps center slot (0,0) to the exact board center", () => {
    const metrics = bureauMetrics(bounds, 100, 140, 50)
    expect(slotCenter({ x: 0, y: 0 }, bounds, metrics)).toEqual({ x: 300, y: 300 })
    expect(slotRect({ x: 0, y: 0 }, bounds, metrics)).toEqual({
      left: 230,
      top: 230,
      size: 140,
    })
  })

  it("produces orthogonal corridor lines and L-shaped link paths", () => {
    const metrics = bureauMetrics(bounds, 100, 140, 50)
    expect(corridorLine({ from: { x: -2, y: 0 }, to: { x: 2, y: 0 } }, bounds, metrics)).toEqual({
      x1: 100,
      y1: 300,
      x2: 500,
      y2: 300,
    })
    expect(linkPath({ x: 0, y: 0 }, { x: 2, y: 2 }, bounds, metrics)).toBe(
      "M 300 300 L 500 300 L 500 500",
    )
  })
})
