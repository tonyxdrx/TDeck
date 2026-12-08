import { render } from "@novadeck/test-kit/render"

import { describe, expect, it } from "../test"
import { GlowStrip } from "./GlowStrip"

describe("the glow strip", () => {
  it("renders as decoration outside the accessibility tree", () => {
    const { container, unmount } = render(<GlowStrip />)
    try {
      const strip = container.querySelector(".glow-strip")
      expect(strip?.getAttribute("aria-hidden")).toBe("true")
      expect(strip?.hasAttribute("role")).toBe(false)
    } finally {
      unmount()
    }
  })
})
