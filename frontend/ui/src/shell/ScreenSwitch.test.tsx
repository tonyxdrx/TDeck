import { nextFrame, render } from "@novadeck/test-kit/render"

import { describe, expect, it } from "../test"
import { ScreenSwitch } from "./ScreenSwitch"

describe("the screen switch", () => {
  it("keeps Accueil and Quotas available in order when layouts are disabled", async () => {
    const onChange = (): void => {}
    const { container, rerender } = render(
      <ScreenSwitch
        screen="home"
        enabledViews={["canvas", "grid"]}
        compact={false}
        onChange={onChange}
      />,
    )
    await nextFrame()
    const radios = (): HTMLInputElement[] => [
      ...container.querySelectorAll<HTMLInputElement>("input[type=radio]"),
    ]
    expect(radios().map((input) => input.getAttribute("aria-label"))).toEqual([
      "Accueil",
      "Grille",
      "Canvas",
      "Quotas",
    ])
    expect(radios().find((input) => input.checked)?.value).toBe("home")

    rerender(<ScreenSwitch screen="quotas" enabledViews={["canvas"]} compact onChange={onChange} />)
    await nextFrame()
    expect(radios().map((input) => input.value)).toEqual(["home", "canvas", "quotas"])
    expect(radios().find((input) => input.checked)?.value).toBe("quotas")
  })
})
