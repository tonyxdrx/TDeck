import { defaultPersonalSettings } from "@novadeck/core/desktop/personal"
import { describe, expect, it } from "vitest"

import { createDemoPersonal } from "./personal"

describe("demo personal settings", () => {
  it("reads the defaults and keeps changes in memory", async () => {
    const personal = createDemoPersonal()
    expect(await personal.get()).toEqual(defaultPersonalSettings)
    const updated = await personal.set({
      shell: "pwsh",
      phone: { address: "my-topic", needs: false },
    })
    expect(updated).toEqual({
      shell: "pwsh",
      phone: { address: "my-topic", needs: false, finished: true },
    })
    expect(await personal.get()).toEqual(updated)
  })
})
