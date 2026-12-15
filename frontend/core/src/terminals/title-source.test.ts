import { MURMUR_NAME } from "../addons/murmur"
import { describe, expect, it } from "../test"
import { sameTitleSource, titleSourceText } from "./title-source"

describe("who a terminal's name is from", () => {
  it("says the person, the agent's terminal, murmur or the default", () => {
    expect(titleSourceText({ kind: "person" })).toBe("Nommé par toi")
    expect(titleSourceText({ kind: "agent", by: "fox" })).toBe("Nommé par l'agent dans @fox")
    expect(titleSourceText({ kind: "murmur" })).toBe(`Nommé par ${MURMUR_NAME}`)
    expect(titleSourceText({ kind: "default" })).toBe("Nom par défaut")
  })
})

describe("whether two names are from the same source", () => {
  it("compares the kind, and for an agent its terminal", () => {
    expect(sameTitleSource({ kind: "murmur" }, { kind: "murmur" })).toBe(true)
    expect(sameTitleSource({ kind: "murmur" }, { kind: "default" })).toBe(false)
    expect(sameTitleSource({ kind: "agent", by: "moth" }, { kind: "agent", by: "fox" })).toBe(false)
    expect(sameTitleSource({ kind: "agent", by: "moth" }, { kind: "agent", by: "moth" })).toBe(true)
  })
})
