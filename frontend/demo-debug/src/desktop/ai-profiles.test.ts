import { describe, expect, it } from "vitest"

import { createDemoAiProfiles, defaultDemoAiProfiles } from "./ai-profiles"

describe("demo AI profiles", () => {
  it("lists the two fake profiles, saves changes in memory, and simulates pass and 401 tests", async () => {
    const profiles = createDemoAiProfiles()
    expect(await profiles.list()).toEqual(defaultDemoAiProfiles)

    expect(
      await profiles.test(
        {
          id: "deepseek",
          name: "DeepSeek",
          provider: "openrouter",
          url: "https://openrouter.ai/api",
          model: "deepseek/deepseek-v4-flash",
        },
        "",
      ),
    ).toEqual({ ok: true })

    expect(
      await profiles.test(
        {
          id: "ollama-cloud",
          name: "Ollama Cloud",
          provider: "ollama",
          url: "https://ollama.com",
          model: "glm-5.3-flash",
        },
        "",
      ),
    ).toEqual({ ok: false, message: "Clé refusée." })

    const saved = await profiles.save(
      {
        name: "Kimi",
        provider: "kimi",
        url: "https://api.moonshot.ai/anthropic",
        model: "kimi-k2.5",
      },
      "sk-fake-7788",
    )
    expect(saved).toMatchObject({
      ok: true,
      profiles: expect.arrayContaining([
        expect.objectContaining({ id: "kimi", name: "Kimi", keyHint: "…7788" }),
      ]),
    })

    const left = await profiles.remove("deepseek")
    expect(left.map((item) => item.id)).toEqual(["ollama-cloud", "kimi"])
  })
})
