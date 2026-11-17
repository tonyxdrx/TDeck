import {
  defaultPersonalSettings,
  maxPhoneAddress,
  personalSettingsOf,
  personalShellProgram,
} from "./personal.js"
import { describe, expect, it } from "./test.js"

describe("personal settings", () => {
  it("gives the defaults when a value or a field is not valid", () => {
    expect(personalSettingsOf(undefined)).toEqual(defaultPersonalSettings)
    expect(personalSettingsOf("broken")).toEqual(defaultPersonalSettings)
    expect(personalSettingsOf({ shell: "bash", phone: { needs: "yes" } })).toEqual(
      defaultPersonalSettings,
    )
  })

  it("keeps valid fields over the base settings, and trims the phone address", () => {
    const first = personalSettingsOf({
      shell: "pwsh",
      phone: { address: "  my-topic  ", needs: false },
    })
    expect(first).toEqual({
      shell: "pwsh",
      phone: { address: "my-topic", needs: false, finished: true },
    })
    expect(personalSettingsOf({ phone: { finished: false } }, first)).toEqual({
      shell: "pwsh",
      phone: { address: "my-topic", needs: false, finished: false },
    })
  })

  it("refuses a phone address that is too long or holds control characters", () => {
    const base = personalSettingsOf({ phone: { address: "kept" } })
    expect(
      personalSettingsOf({ phone: { address: "a".repeat(maxPhoneAddress + 1) } }, base).phone
        .address,
    ).toBe("kept")
    expect(personalSettingsOf({ phone: { address: "bad\nline" } }, base).phone.address).toBe("kept")
    expect(personalSettingsOf({ phone: { address: "bad\u007fchar" } }, base).phone.address).toBe(
      "kept",
    )
  })

  it("names the program for each Windows shell choice", () => {
    expect(personalShellProgram("default")).toBeUndefined()
    expect(personalShellProgram("powershell")).toBe("powershell.exe")
    expect(personalShellProgram("pwsh")).toBe("pwsh.exe")
  })
})
