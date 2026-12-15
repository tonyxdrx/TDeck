import { page, type Locator } from "vitest/browser"

import { windowMenu } from "../support/companions"
import { openMessagesDemo } from "../support/messages"
import { terminal, terminalTab } from "../support/workspace"
import { describe, expect, it } from "../test"

const choose = async (menu: Locator, current: string, level: string): Promise<void> => {
  await menu.getByRole("menuitem", { name: `Mode auto : ${current}`, exact: true }).click()
  await page.getByRole("menuitem", { name: level, exact: true }).click()
}

describe("The auto-reply level in a terminal's menu", () => {
  it("is set from the tab's menu, and the window's header wears its badge", async () => {
    await openMessagesDemo()
    const name = "Checkout review"
    await terminalTab(name).click()
    await choose(await windowMenu(name), "Manuel", "Full auto")
    const badge = terminal(name).getByRole("button", { name: "Full auto", exact: true })
    await expect.element(badge).toBeVisible()
    // The tab's menu reads the same level back.
    const menu = await windowMenu(name)
    await expect
      .element(menu.getByRole("menuitem", { name: "Mode auto : Full auto", exact: true }))
      .toBeVisible()
  })

  it("is set from the header's menu too", async () => {
    await openMessagesDemo()
    const name = "Checkout review"
    await terminalTab(name).click()
    await terminal(name).getByRole("heading").click({ button: "right" })
    const menu = page.getByRole("menu", { name: /^Actions pour Checkout review/ })
    await choose(menu, "Manuel", "Réponse auto")
    await expect
      .element(terminal(name).getByRole("button", { name: "Auto", exact: true }))
      .toBeVisible()
  })
})
