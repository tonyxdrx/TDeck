import {
  checkAiProfile,
  keyHint,
  type AiProfileDraft,
  type AiProfileSaved,
  type AiProfileTest,
  type AiProfileView,
} from "@novadeck/core/desktop/ai-profiles"
import type { Backend } from "@novadeck/core/port"

export const deepseekDemoProfile: AiProfileView = {
  id: "deepseek",
  name: "DeepSeek",
  provider: "openrouter",
  url: "https://openrouter.ai/api",
  model: "deepseek/deepseek-v4-flash",
  keyHint: "…4210",
}

// The browser's stand-in for the desktop app's AI profiles: keeps profiles in memory so
// the Perso tab and the sidebar's menu can be seen and exercised in the demo without any real key
// or network call. Testing the "ollama-cloud" profile or a key ending in "401"
// simulates a 401 failure; any other valid profile succeeds.
export const createDemoAiProfiles = (
  initial: readonly AiProfileView[],
): NonNullable<Backend["aiProfiles"]> => {
  let kept = [...initial]
  return {
    list: () => Promise.resolve(kept),
    save: (draft: AiProfileDraft, key: string): Promise<AiProfileSaved> => {
      const given = key.trim() ? key : undefined
      const checked = checkAiProfile(draft, kept, given)
      if (!checked.ok) return Promise.resolve(checked)
      const { profile } = checked
      const before = kept.find((each) => each.id === profile.id)
      const hint = given !== undefined ? keyHint(given) : before?.keyHint
      if (!hint) return Promise.resolve({ ok: false, errors: ["La clé API est obligatoire."] })
      const entry: AiProfileView = { ...profile, keyHint: hint }
      kept = before ? kept.map((each) => (each === before ? entry : each)) : [...kept, entry]
      return Promise.resolve({ ok: true, profiles: kept })
    },
    remove: (id: string) => {
      kept = kept.filter((each) => each.id !== id)
      return Promise.resolve(kept)
    },
    test: (draft: AiProfileDraft, key: string): Promise<AiProfileTest> => {
      const given = key.trim() ? key : undefined
      const checked = checkAiProfile(draft, [], given)
      if (!checked.ok) return Promise.resolve({ ok: false, message: checked.errors.join(" ") })
      const before = kept.find((each) => each.id === checked.profile.id)
      if (!given && !before?.keyHint)
        return Promise.resolve({ ok: false, message: "La clé API est obligatoire." })
      if (checked.profile.id === "ollama-cloud" || given?.endsWith("401"))
        return Promise.resolve({ ok: false, message: "Clé refusée." })
      return Promise.resolve({ ok: true })
    },
  }
}
