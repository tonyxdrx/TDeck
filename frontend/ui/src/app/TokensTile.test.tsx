// @vitest-environment jsdom
import { render } from "@novadeck/test-kit/render"
import { vi } from "vitest"

import { describe, expect, it } from "../test"
import type { TokenRow } from "./quota-tokens"
import type { TokenAdvice } from "./tokens-advice"
import { TokensTile } from "./TokensTile"

const now = Date.UTC(2026, 11, 14, 12, 0, 0)

describe("TokensTile", () => {
  it("reports missing metrics honestly without inventing alerts", () => {
    render(<TokensTile rows={[]} buckets={[]} prices={[]} rate={undefined} now={now} />)
    expect(document.body.textContent).toContain("Aucune mesure de jetons disponible")
    expect(document.body.textContent).toContain("Coût du jour : inconnu")
    expect(document.querySelector('[aria-label="Alertes de surconsommation"]')).toBeNull()
  })

  it("displays token totals, cache share, alerts and manual apply advice", () => {
    const onApplyAdvice = vi.fn<(terminalId: string, advice: TokenAdvice) => void>()
    const rows: TokenRow[] = [
      {
        id: "t1",
        source: "claude",
        task: "Relecture",
        usage: {
          program: "claude",
          model: "opus",
          effort: null,
          limits: [],
          context: { occupied: 90_000, capacity: 100_000 },
          usage: { input: 120_000, output: 300, cacheRead: 10_000, cacheWrite: 2000 },
        },
      },
    ]

    render(
      <TokensTile
        rows={rows}
        buckets={[]}
        prices={[]}
        rate={undefined}
        now={now}
        onApplyAdvice={onApplyAdvice}
      />,
    )

    expect(document.body.textContent).toContain("Entrée : 120 k")
    expect(document.body.textContent).toContain("Part du cache : 8 %")
    expect(document.body.textContent).toContain("Relecture — Contexte presque plein")
    expect(document.body.textContent).toContain("Relecture — Passer sur sonnet")

    const applyButton = Array.from(document.querySelectorAll("button")).find(
      (el) => el.textContent?.trim() === "Appliquer",
    )
    expect(applyButton).toBeTruthy()
    expect(onApplyAdvice).not.toHaveBeenCalled()
    applyButton!.click()
    expect(onApplyAdvice).toHaveBeenCalledTimes(1)
  })
})
