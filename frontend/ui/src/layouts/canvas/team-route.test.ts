import { describe, expect, it } from "vitest"

import { wireCurve, wireRoute } from "./team-route"

const lead = { x: 40, y: 30, width: 300, height: 172 }
const header = 27

describe("The team wire's route on the canvas", () => {
  it("joins the facing header edges when cards sit side by side", () => {
    const worker = { ...lead, x: 420, y: 60 }
    expect(wireCurve(wireRoute(lead, worker, header))).toBe("M 340 57 C 380 57, 380 87, 420 87")
    expect(wireCurve(wireRoute(worker, lead, header))).toBe("M 420 87 C 380 87, 380 57, 340 57")
  })

  it("joins the facing top and bottom edges when cards sit above one another", () => {
    const worker = { ...lead, x: 110, y: 320 }
    expect(wireCurve(wireRoute(lead, worker, header))).toBe("M 190 202 C 190 261, 260 261, 260 320")
    expect(wireCurve(wireRoute(worker, lead, header))).toBe("M 260 320 C 260 261, 190 261, 190 202")
  })

  it("uses each card's current lift at its own end of the arrow", () => {
    const worker = { ...lead, x: 110, y: 320 }
    expect(wireCurve(wireRoute(lead, worker, header), -5, -1)).toBe(
      "M 190 197 C 190 258, 260 258, 260 319",
    )
  })
})
