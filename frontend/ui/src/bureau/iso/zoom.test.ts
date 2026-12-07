import { describe, expect, it } from "vitest"

import { createIso } from "./iso"
import { roomFrames } from "./scene-qg"
import { easeInOutCubic, roomViewBox, scaleViewBox } from "./zoom"

describe("zoom", () => {
  it("includes every floor and wall corner with margin and the scene aspect ratio", () => {
    const rooms = roomFrames({
      overflow: { rech: 0, page: 0, oll: 0 },
      extraCols: { rech: 4, page: 1, oll: 1 },
      subtitles: { rech: undefined, page: undefined, chef: undefined, oll: undefined },
    })
    for (const room of rooms) {
      const box = roomViewBox(room)
      expect(box[2] / box[3]).toBeCloseTo(1280 / 700)
      for (const x of [room.x, room.x + room.w])
        for (const y of [room.y, room.y + room.d])
          for (const z of [0, 1.6]) {
            const [px, py] = createIso().P(x, y, z)
            expect(px).toBeGreaterThan(box[0])
            expect(px).toBeLessThan(box[0] + box[2])
            expect(py).toBeGreaterThan(box[1])
            expect(py).toBeLessThan(box[1] + box[3])
          }
    }
  })
  it("eases and limits pointer zoom", () => {
    expect([0, 0.5, 1].map(easeInOutCubic)).toEqual([0, 0.5, 1])
    const base: [number, number, number, number] = [0, 0, 1280, 700]
    expect(scaleViewBox(base, base, 100, 640, 350)[2]).toBeCloseTo(1280 / 3)
    expect(scaleViewBox(base, base, 0.01, 640, 350)).toEqual(base)
  })
})
