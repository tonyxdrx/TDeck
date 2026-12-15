// @vitest-environment jsdom
import { render } from "@novadeck/test-kit/render"
import { vi } from "vitest"

import { describe, expect, it } from "../test"
import type { TokenRow } from "./quota-tokens"
import type { TokenSamples } from "./token-samples"
import type { TokenAdvice } from "./tokens-advice"
import { TokensTile } from "./TokensTile"

const now = new Date(2026, 11, 14, 9, 0, 0).getTime()

const rowOf = (model: string): TokenRow => ({
  id: "t1",
  source: "claude",
  task: "Relecture",
  usage: {
    program: "claude",
    model,
    effort: null,
    limits: [],
    context: { occupied: 40_000, capacity: 1_000_000 },
    usage: { input: 900_000, output: 3000, cacheRead: 2_000_000, cacheWrite: 0 },
  },
})

const samplesOf = (row: TokenRow, count: number, everySeconds: number): TokenSamples =>
  new Map([
    [
      row.id,
      {
        usage: row.usage!,
        samples: Array.from({ length: count }, (_, index) => ({
          at: now - index * everySeconds * 1000,
          input: 1000,
          output: 300,
          requests: 1,
        })),
      },
    ],
  ])

const alerts = (): string =>
  document.querySelector('[aria-label="Alertes de surconsommation"]')?.textContent ?? ""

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
        samples={samplesOf(rows[0]!, 5, 60)}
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

  it("never reads a session's totals as one request", () => {
    render(
      <TokensTile rows={[rowOf("Opus 5.5")]} buckets={[]} prices={[]} rate={undefined} now={now} />,
    )
    expect(alerts()).toBe("")
    expect(document.body.textContent).toContain("boucles non surveillées : Relecture")
    expect(document.body.textContent).not.toContain("Éviter la lecture")
  })

  it("flags a loop and the day's budget from what was measured", () => {
    const row = rowOf("Opus 5.5")
    render(
      <TokensTile
        rows={[row]}
        buckets={[]}
        prices={[]}
        rate={undefined}
        now={now}
        samples={samplesOf(row, 24, 15)}
        dayTokens={600_000}
        dayBudget={1_000_000}
      />,
    )
    expect(alerts()).toContain("Boucle probable")
    expect(alerts()).toContain("Budget du jour entamé trop vite")
  })

  it("writes a saving in the currency it was converted to", () => {
    const row = rowOf("Opus 5.5")
    render(
      <TokensTile
        rows={[row]}
        buckets={[]}
        prices={[]}
        rate={{ usdPerEuro: 1.25, date: "2026-12-14" }}
        now={now}
        samples={samplesOf(row, 5, 60)}
      />,
    )
    const advice = document.querySelector('[aria-label="Recommandations"] li')
    expect(advice?.textContent).toContain("Passer sur claude-sonnet-5-5")
    expect(advice?.textContent).toContain("€")
    expect(advice?.getAttribute("title")).toContain("€")
    expect(advice?.getAttribute("title")).not.toContain("$")
  })
})
