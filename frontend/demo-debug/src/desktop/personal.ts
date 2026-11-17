import {
  defaultPersonalSettings,
  personalSettingsOf,
  phoneTargetOf,
  type PersonalChange,
  type PersonalSettings,
} from "@novadeck/core/desktop/personal"
import type { Backend } from "@novadeck/core/port"

// The browser's stand-in for the desktop app's personal settings: keeps changes in memory so
// the Perso tab can be seen and exercised in the demo.
export const createDemoPersonal = (
  initial: PersonalSettings = defaultPersonalSettings,
): NonNullable<Backend["personal"]> => {
  let current = initial
  return {
    get: () => Promise.resolve(current),
    set: (change: PersonalChange) => {
      current = personalSettingsOf(change, current)
      return Promise.resolve(current)
    },
    // The demo sends nothing: an address it can read passes, as the app's would.
    testPhone: (address: string) =>
      Promise.resolve(
        phoneTargetOf(address)
          ? { ok: true as const }
          : { ok: false as const, reason: "Adresse non reconnue." },
      ),
    shells: true,
  }
}
