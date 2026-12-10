import { render } from "@novadeck/test-kit/render"

import { TDeckLogo, TDeckMark, brandName } from "./TDeckLogo"
import { describe, expect, it } from "./test"

describe("TDeckLogo", () => {
  it("draws the T and wordmark inside a decorative logo without a halo", () => {
    const view = render(<TDeckLogo />)
    try {
      const logo = view.container.firstElementChild
      expect(logo?.getAttribute("aria-hidden")).toBe("true")
      expect(Array.from(logo?.children ?? [], (part) => part.textContent)).toEqual(["T", brandName])
      expect(logo?.firstElementChild?.classList.contains("halo")).toBe(false)
    } finally {
      view.unmount()
    }
  })

  it("scales TDeckMark when given a custom size", () => {
    const view = render(<TDeckMark size={44} />)
    try {
      const mark = view.container.firstElementChild as HTMLElement
      expect(mark.textContent).toBe("T")
      expect(mark.style.getPropertyValue("--_size")).toBe("44px")
    } finally {
      view.unmount()
    }
  })
})
