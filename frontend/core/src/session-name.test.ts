import { sessionName } from "./session-name"
import { describe, expect, it } from "./test"

describe("a session's automatic name", () => {
  it("is the minute it started, in French", () => {
    expect(sessionName(new Date(2026, 10, 6, 22, 11).getTime())).toBe("6 nov., 22:11")
    expect(sessionName(new Date(2026, 10, 6, 0, 5).getTime())).toBe("6 nov., 00:05")
  })
})
