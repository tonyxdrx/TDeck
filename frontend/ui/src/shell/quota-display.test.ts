import { day, hour, minute, second } from "@novadeck/core/units"

import { describe, expect, it } from "../test"
import { formatCountdown } from "./quota-display"

describe("the quota reset countdown", () => {
  it.each([
    [-second, "0 h 0 min 00 s"],
    [2 * hour + 14 * minute + 5 * second, "2 h 14 min 05 s"],
    [day, "24 h 0 min 00 s"],
    [day + 10 * hour + minute + 5 * second, "1 j 10 h 1 min"],
  ])("formats %s milliseconds as %s", (duration, label) => {
    expect(formatCountdown(duration)).toBe(label)
  })
})
