import { describe, expect, it } from "vitest"

import { aiProfileId, checkAiProfile, keyHint } from "./ai-profiles.js"

const draft = {
  name: " Équipe IA ",
  provider: "other",
  url: "https://example.test/",
  model: "model",
  fastModel: "",
}
describe("AI profiles", () => {
  it("normalizes a new profile and preserves an existing id", () => {
    expect(aiProfileId(" Équipe -- IA ! ")).toBe("equipe-ia")
    expect(checkAiProfile(draft, [])).toEqual({
      ok: true,
      profile: {
        id: "equipe-ia",
        name: "Équipe IA",
        provider: "other",
        url: "https://example.test",
        model: "model",
      },
    })
    expect(checkAiProfile({ ...draft, id: "ancien" }, [])).toMatchObject({
      ok: true,
      profile: { id: "ancien" },
    })
    expect(keyHint("fake1234")).toBe("…1234")
  })
  it("rejects invalid input and duplicate names", () => {
    const first = checkAiProfile(draft, [])
    if (!first.ok) throw new Error("invalid fixture")
    expect(checkAiProfile(draft, [first.profile]).ok).toBe(false)
    for (const bad of [
      null,
      { ...draft, name: "!!!" },
      { ...draft, provider: "wrong" },
      { ...draft, url: "http://example.test" },
      { ...draft, url: "https://example.test/v1/" },
      { ...draft, model: "two words" },
      { ...draft, fastModel: 1 },
      { ...draft, subscription: "yes" },
    ])
      expect(checkAiProfile(bad, []).ok).toBe(false)
    expect(checkAiProfile({ ...draft, url: "http://localhost:1234" }, [], "bad key").ok).toBe(false)
    expect(checkAiProfile({ ...draft, url: "http://127.0.0.1:1234" }, [], "fake").ok).toBe(true)
  })
})
