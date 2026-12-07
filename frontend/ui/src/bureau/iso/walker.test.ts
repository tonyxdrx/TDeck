import { describe, expect, it } from "vitest"

import { walkFrame } from "./walker"

describe("walkFrame", () => {
  it("moves at 1.6 units per second and slides into a seat", () => {
    const path = [
      { x: 0, y: 0 },
      { x: 1.6, y: 0 },
    ]
    expect(walkFrame(path, 0.5).x).toBeCloseTo(0.8)
    expect(walkFrame(path, 1.15, { x: 1.6, y: 0.6 }).y).toBeCloseTo(0.3)
    expect(walkFrame(path, 1.3, { x: 1.6, y: 0.6 }).done).toBe(true)
  })
  it("faces screen left and stops bouncing on arrival", () => {
    const path = [
      { x: 1, y: 0 },
      { x: 0, y: 0 },
    ]
    expect(walkFrame(path, 0.1).mirror).toBe(true)
    expect(walkFrame(path, 1).bounce).toBe(0)
  })
})
