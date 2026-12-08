import { render } from "@novadeck/test-kit/render"

import { TDeckLogo } from "./TDeckLogo"
import { describe, expect, it } from "./test"

describe("TDeckLogo", () => {
  it("draws the T and wordmark inside a decorative logo", () => {
    const view = render(<TDeckLogo />)
    try {
      const logo = view.container.firstElementChild
      expect(logo?.getAttribute("aria-hidden")).toBe("true")
      expect(Array.from(logo?.children ?? [], (part) => part.textContent)).toEqual(["T", "TDeck"])
    } finally {
      view.unmount()
    }
  })
})
