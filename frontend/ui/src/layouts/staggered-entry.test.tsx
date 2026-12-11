import { render } from "@novadeck/test-kit/render"

import { describe, expect, it } from "../test"
import { useStaggeredEntry } from "./staggered-entry"

const List = ({ visit, rows }: { visit: string; rows: readonly string[] }) => {
  const entry = useStaggeredEntry<HTMLUListElement>(":scope > li", visit)
  return (
    <ul ref={entry}>
      {rows.map((row) => (
        <li key={row}>{row}</li>
      ))}
    </ul>
  )
}

describe("staggered entry", () => {
  it("takes a snapshot on arrival and keeps existing rows as the list changes", () => {
    const view = render(<List visit="grid" rows={["Claude", "Codex"]} />)
    const delays = () =>
      [...view.container.querySelectorAll<HTMLElement>("[data-staggered-entry]")].map((row) =>
        row.style.getPropertyValue("--_entry-delay"),
      )
    const claude = view.container.querySelector("li")
    expect(delays()).toEqual(["0ms", "80ms"])

    view.rerender(<List visit="grid" rows={["Claude", "Codex", "Antigravity"]} />)
    expect(view.container.querySelector("li")).toBe(claude)
    expect(delays()).toEqual(["0ms", "80ms"])

    view.rerender(<List visit="focus" rows={["Claude", "Codex", "Antigravity"]} />)
    expect(view.container.querySelector("li")).toBe(claude)
    expect(delays()).toEqual(["0ms", "80ms", "160ms"])
  })
})
