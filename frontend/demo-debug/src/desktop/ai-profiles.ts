import type { AiProfileView } from "@novadeck/core/desktop/ai-profiles"
import {
  createDemoAiProfiles as createProfiles,
  deepseekDemoProfile,
} from "@novadeck/demo/ai-profiles"

export const defaultDemoAiProfiles: readonly AiProfileView[] = [
  deepseekDemoProfile,
  {
    id: "ollama-cloud",
    name: "Ollama Cloud",
    provider: "ollama",
    url: "https://ollama.com",
    model: "glm-5.3-flash",
    subscription: true,
    keyHint: "…9901",
  },
]

export const createDemoAiProfiles = (initial = defaultDemoAiProfiles) => createProfiles(initial)
