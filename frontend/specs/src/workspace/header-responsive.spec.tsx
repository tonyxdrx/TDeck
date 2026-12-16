import { onTestFinished } from "vitest"
import { page } from "vitest/browser"

import { nextFrames, openWorkspace } from "../support/workspace"
import { describe, expect, it } from "../test"

describe("workspace header at desktop widths", () => {
  it("keeps view labels and actions within the bar without overlap, with either panel state", async () => {
    onTestFinished(() => page.viewport(1440, 900))
    await openWorkspace()
    for (const width of [1000, 1100, 1101, 1106, 1200, 1201, 1383, 1500, 1501, 1600, 1920]) {
      // The same browser is resized and measured in order.
      // eslint-disable-next-line no-await-in-loop
      await page.viewport(width, 900)
      for (const panel of ["open", "closed"]) {
        const toggle = page.getByRole("button", {
          name: panel === "open" ? "Afficher le panneau droit" : "Replier le panneau droit",
        })
        // The panel must finish changing before its header is measured.
        // eslint-disable-next-line no-await-in-loop
        if (toggle.elements().length) await toggle.click()
        // eslint-disable-next-line no-await-in-loop
        await nextFrames(2)
        const header = document.querySelector<HTMLElement>(".app-header")!
        const rect = header.getBoundingClientRect()
        const workspace = header.querySelector<HTMLElement>(".header-workspace")!
        const workspaceBox = workspace.getBoundingClientRect()
        for (const element of workspace.children) {
          const box = element.getBoundingClientRect()
          expect(box.left, `${width} ${panel} workspace item left`).toBeGreaterThanOrEqual(
            workspaceBox.left - 0.5,
          )
          expect(box.right, `${width} ${panel} workspace item right`).toBeLessThanOrEqual(
            workspaceBox.right + 0.5,
          )
        }
        const groups = [
          ...header.querySelectorAll<HTMLElement>(
            ".header-workspace, [data-workspace-view-switch], .header-actions > button, .header-theme-choices",
          ),
        ].filter((el) => el.getBoundingClientRect().width > 0)
        const boxes = groups
          .map((el) => ({
            name: el.getAttribute("aria-label") ?? el.className,
            box: el.getBoundingClientRect(),
          }))
          .toSorted((a, b) => a.box.left - b.box.left)
        for (const [index, item] of boxes.entries()) {
          expect(item.box.left, `${width} ${panel} ${item.name} left`).toBeGreaterThanOrEqual(
            rect.left,
          )
          expect(item.box.right, `${width} ${panel} ${item.name} right`).toBeLessThanOrEqual(
            rect.right,
          )
          if (index)
            expect(
              item.box.left,
              `${width} ${panel} ${boxes[index - 1]!.name} / ${item.name}`,
            ).toBeGreaterThanOrEqual(boxes[index - 1]!.box.right - 0.5)
        }
        for (const label of header.querySelectorAll<HTMLElement>(
          ".header-screen-choice > span:not(.sr-only)",
        )) {
          expect(label.getBoundingClientRect().width, `${width} view label`).toBeGreaterThan(0)
          expect(label.scrollWidth, `${width} view label clipped`).toBeLessThanOrEqual(
            label.clientWidth + 1,
          )
        }
        const search = header.querySelector<HTMLElement>(".header-search")!
        const searchBox = search.getBoundingClientRect()
        expect(searchBox.width, `${width} ${panel} search maximum width`).toBeLessThanOrEqual(340)
        expect(
          page.getByRole("button", { name: "Rechercher un terminal" }).elements(),
        ).toHaveLength(1)
        const views = header
          .querySelector<HTMLElement>("[data-workspace-view-switch]")!
          .getBoundingClientRect()
        const actions = header
          .querySelector<HTMLElement>(".header-actions")!
          .getBoundingClientRect()
        const free = actions.left - views.right
        if (free >= 300 - searchBox.width + 2)
          expect(
            searchBox.width,
            `${width} ${panel} search uses available space`,
          ).toBeGreaterThanOrEqual(299)
        const textWidth = search.querySelector<HTMLElement>("span")!.getBoundingClientRect().width
        expect(
          textWidth === 0 || textWidth >= 100,
          `${width} ${panel} readable search text: ${textWidth}`,
        ).toBe(true)
        for (const element of search.querySelectorAll<HTMLElement>("svg, kbd")) {
          const box = element.getBoundingClientRect()
          if (element.tagName.toLowerCase() === "svg" && width > 1500) continue
          expect(box.width, `${width} ${panel} search control visible`).toBeGreaterThan(0)
          expect(box.left, `${width} ${panel} search control left`).toBeGreaterThanOrEqual(
            searchBox.left,
          )
          expect(box.right, `${width} ${panel} search control right`).toBeLessThanOrEqual(
            searchBox.right,
          )
        }
      }
    }
  })

  it("keeps the search button at 32px on narrow screens", async () => {
    onTestFinished(() => page.viewport(1440, 900))
    await page.viewport(800, 900)
    await openWorkspace()
    const search = page.getByRole("button", { name: "Rechercher un terminal" })
    expect(search.elements()).toHaveLength(1)
    expect(search.element().getBoundingClientRect().width).toBe(32)
  })
})
