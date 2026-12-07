import { describe, expect, it } from "vitest"

import { sortNearby } from "./BureauSvg"
import type { Item } from "./iso"

describe("sortNearby", () => {
  it("reorders only the walker and objects within two units", () => {
    const far1: Item = { key: 100, svg: null, bb: [20, 20, 21, 21] }
    const near1: Item = { key: 8, svg: null, bb: [3, 3, 4, 4] }
    const moving: Item = { key: 1, svg: null, bb: [1, 1, 1.2, 1.2] }
    const near2: Item = { key: 3, svg: null, bb: [2, 2, 3, 3] }
    const far2: Item = { key: 0, svg: null, bb: [30, 30, 31, 31] }
    const before = [far1, near1, moving, near2, far2]
    const after = sortNearby(before, moving, 3, 3)
    expect(after[0]).toBe(far1)
    expect(after[4]).toBe(far2)
    expect(after.slice(1, 4)).toEqual([near2, moving, near1])
    expect(after.filter((item, index) => item !== before[index]).length).toBeLessThanOrEqual(3)
  })
})
import { render } from "@novadeck/test-kit/render"
import { act, createElement, createRef } from "react"
import { vi } from "vitest"

import { BureauSvg } from "./BureauSvg"
import { useWalkers } from "./useWalkers"

it("does not start animation inside a paused Bureau", async () => {
  const raf = vi.spyOn(window, "requestAnimationFrame")
  const ref = createRef<Pick<ReturnType<typeof useWalkers>, "startWalk">>()
  const { unmount } = render(
    createElement("div", { "data-paused": "true" }, createElement(BureauSvg, { walkerRef: ref })),
  )
  await act(async () => {})
  act(() => {
    ref.current!.startWalk("quartz", { x: 1.75, y: 1.4 }, { x: 4, y: 7 })
  })
  expect(raf).not.toHaveBeenCalled()
  unmount()
  raf.mockRestore()
})
import { renderToStaticMarkup } from "react-dom/server"

import { buildQG } from "./scene-qg"
it.each([false, true])("preserves the static painter output (dark=%s)", (dark) => {
  const markup = renderToStaticMarkup(createElement(BureauSvg, { dark }))
  const expected = renderToStaticMarkup(createElement("g", null, buildQG(dark).render())).slice(
    3,
    -4,
  )
  expect(markup).toContain(expected)
})
it("does not schedule animation while the document is hidden", async () => {
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true)
  const raf = vi.spyOn(window, "requestAnimationFrame")
  const ref = createRef<Pick<ReturnType<typeof useWalkers>, "startWalk">>()
  const { unmount } = render(createElement(BureauSvg, { walkerRef: ref }))
  await act(async () => {})
  act(() => {
    ref.current!.startWalk("quartz", { x: 1.75, y: 1.4 }, { x: 4, y: 7 })
  })
  expect(raf).not.toHaveBeenCalled()
  unmount()
  raf.mockRestore()
  hidden.mockRestore()
})
it("renders a walking creature at its changing position", () => {
  const position = { x: 4, y: 7, done: false, bounce: 1, mirror: true, key: 10.95, opacity: 1 }
  const markup = renderToStaticMarkup(createElement(BureauSvg, { walking: { quartz: position } }))
  expect(markup).toContain("translate(0 -1)")
  expect(markup).toContain("scale(-1 1)")
})
