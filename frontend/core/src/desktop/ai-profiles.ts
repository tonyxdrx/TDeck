// This personal build's AI profiles, as the page reads and changes them. The core can't
// import the protocol's wire contracts, so this mirrors its AI profile types, which
// frontend/runner-adapter/src/desktop/app.test.ts checks they fit.

export {
  aiProfileId,
  aiProviders,
  checkAiProfile,
  keyHint,
  type AiProfile,
  type AiProfileView,
  type AiProviderId,
} from "@novadeck/protocol/ai-profiles"

import { checkAiProfile, type AiProfile, type AiProfileView } from "@novadeck/protocol/ai-profiles"

export type AiProfileDraft = Omit<AiProfile, "id"> & { readonly id?: string }

export type AiProfileSaved =
  | { readonly ok: true; readonly profiles: readonly AiProfileView[] }
  | { readonly ok: false; readonly errors: readonly string[] }

export type AiProfileTest = { readonly ok: true } | { readonly ok: false; readonly message: string }

const record = (value: unknown): Record<string, unknown> | undefined =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined

// The AI profiles a value holds, each checked on its own; invalid entries are dropped.
export const aiProfilesOf = (value: unknown): readonly AiProfileView[] => {
  if (!Array.isArray(value)) return []
  const kept: AiProfileView[] = []
  for (const item of value) {
    const entry = record(item)
    if (!entry) continue
    const checked = checkAiProfile(entry, kept)
    if (!checked.ok) continue
    const hint =
      typeof entry.keyHint === "string" && entry.keyHint.trim() ? entry.keyHint.trim() : null
    kept.push({ ...checked.profile, keyHint: hint })
  }
  return kept
}
