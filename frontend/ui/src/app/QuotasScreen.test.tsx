import { accountUsage } from "@novadeck/core/agents/account-usage"
import { hour } from "@novadeck/core/units"
import { render } from "@novadeck/test-kit/render"

import { describe, expect, it } from "../test"
import { quotaPace, quotaProjection, recordQuotaUsage } from "./quota-history"
import { profileCredits, profileTotals, tokenSource } from "./quota-tokens"
import { QuotaCards } from "./QuotasScreen"
import { TokenCharts, TokenProfileCard, TokenTable } from "./QuotaTokenDetails"

const now = Date.now()
const quotaWindows = (used: number, resetsAt = now + hour) =>
  accountUsage(
    [{ context: "project/session", id: "c", program: "claude" }],
    {
      "project/session": {
        c: {
          model: null,
          effort: null,
          context: null,
          limits: [
            { minutes: 300, used, resetsAt },
            { minutes: 10_080, used: 0.6, resetsAt: null, scope: "Fable" },
            { minutes: 10_080, used: 0.8, resetsAt: null, scope: "Sonnet" },
          ],
        },
      },
    },
    now,
  )

describe("quota cards", () => {
  it("shows each actual window, including scoped windows and unknown resets", () => {
    const page = render(
      <QuotaCards accounts={quotaWindows(0.42)} history={new Map()} unavailable={[]} />,
    )
    const cards = [...page.container.querySelectorAll("article")]
    expect(cards.map((card) => card.querySelector("header span")?.textContent)).toEqual([
      "fenêtre 5 h",
      "Fable",
      "Sonnet",
    ])
    expect(cards.map((card) => card.querySelector(".quota-ring")?.getAttribute("style"))).toEqual([
      "--quota-fill: var(--quota-ok); --quota-used: 42%;",
      "--quota-fill: var(--quota-warn); --quota-used: 60%;",
      "--quota-fill: var(--quota-danger); --quota-used: 80%;",
    ])
    expect(cards[0]?.querySelector("time")?.dateTime).toBe(new Date(now + hour).toISOString())
    expect(cards[0]?.querySelector(".quota-used")?.textContent).toBe("utilisé42 %sur la fenêtre")
    expect(cards[1]?.textContent).toContain("Réinitialisation inconnue")
  })

  it("only shows unavailable cards for providers the page knows", () => {
    const page = render(
      <QuotaCards
        accounts={[]}
        history={new Map()}
        unavailable={[{ id: "deepseek", name: "DeepSeek" }]}
      />,
    )
    expect(page.container.textContent).toBe("DeepSeekNon disponible")
    page.rerender(
      <QuotaCards
        accounts={[]}
        history={new Map()}
        unavailable={[{ id: "deepseek", name: "DeepSeek" }]}
        balance={{ ok: true, balances: [{ currency: "CNY", total: "12.34" }] }}
      />,
    )
    expect(page.container.textContent).toBe("DeepSeekSolde : 12,34 CNY")
    page.rerender(<QuotaCards accounts={[]} history={new Map()} unavailable={[]} />)
    expect(page.container.textContent).toBe("Aucune fenêtre de quota disponible.")
  })
})

describe("quota projection", () => {
  it("waits for three points and starts over at the next reset", () => {
    const first = recordQuotaUsage(new Map(), quotaWindows(0.4), now)
    const second = recordQuotaUsage(first, quotaWindows(0.5), now + 30_000)
    const third = recordQuotaUsage(second, quotaWindows(0.6), now + 60_000)
    expect(quotaProjection([...second.values()][0]!)).toBeUndefined()
    expect(quotaProjection([...third.values()][0]!)).toBeCloseTo(120_000)
    expect(quotaProjection([...third.values()][1]!)).toBeUndefined()
    const reset = recordQuotaUsage(third, quotaWindows(0.1, now + 2 * hour), now + hour)
    expect([...reset.values()][0]).toHaveLength(1)
  })

  it("uses the observed pace and compares it with the reset", () => {
    const window = quotaWindows(0.6)[0]!.windows[0]!
    const points = [0.4, 0.5, 0.6].map((used, index) => ({ at: now + index * 30_000, used }))
    expect(quotaPace(window, points.slice(0, 2))).toEqual({ kind: "unknown" })
    expect(quotaPace({ ...window, resetsAt: now + 90_000 }, points)).toEqual({ kind: "lasting" })
    expect(
      quotaPace(
        window,
        points.map((point) => ({ ...point, used: 0.6 })),
      ),
    ).toEqual({
      kind: "margin",
    })
    expect(quotaPace(window, points)).toMatchObject({
      kind: "filling",
    })
    expect(quotaPace({ ...window, used: 1 }, [])).toEqual({ kind: "full" })
  })
})

describe("token details", () => {
  it("shows hours or days and explains an empty period", () => {
    const at = Math.floor(now / hour) * hour
    const buckets = [{ at, source: "claude", usage: { input: 5_000 } }]
    const page = render(<TokenCharts buckets={buckets} now={at} days={1} profiles={[]} />)
    expect(page.container.querySelector(".token-timeline")?.children).toHaveLength(24)
    expect(page.container.querySelector(".token-column")?.ariaLabel).toBe("maintenant : 5 k jetons")
    page.rerender(<TokenCharts buckets={buckets} now={at} days={7} profiles={[]} />)
    expect(page.container.querySelector(".token-timeline")?.children).toHaveLength(7)
    page.rerender(<TokenCharts buckets={[]} now={at} days={30} profiles={[]} />)
    expect(page.container.querySelector(".token-column")).toBeNull()
    expect(page.container.textContent).toContain("Aucun historique de jetons sur cette période.")
  })

  it("uses the launched profile's name and totals without inventing a DeepSeek limit", () => {
    const source = "profile/work"
    const profiles = [
      {
        id: "work",
        name: "DeepSeek travail",
        provider: "deepseek" as const,
        url: "https://example.test",
        model: "deepseek",
        keyHint: null,
      },
    ]
    const usage = {
      model: "deepseek",
      effort: null,
      context: null,
      limits: [],
      usage: { input: 500 },
    }
    const totals = profileTotals([
      { id: "a", task: "Import", source, usage },
      { id: "b", task: "Tests", source, usage },
      { id: "c", task: "Harnais", source: "claude", usage },
    ])
    const page = render(
      <TokenProfileCard {...tokenSource(source, profiles)} usage={totals.get(source)} deepseek />,
    )
    expect(page.container.textContent).toContain("DeepSeek travail")
    expect(page.container.textContent).toContain("1 k jetons")
    expect(page.container.textContent).toContain("Solde : …")
    expect(page.container.querySelector(".quota-ring")).toBeNull()
    page.rerender(
      <TokenProfileCard
        {...tokenSource(source, profiles)}
        usage={totals.get(source)}
        deepseek
        balance={{ ok: false, reason: "clé refusée" }}
      />,
    )
    expect(page.container.textContent).toContain("Solde : inconnu (clé refusée)")
    page.rerender(
      <TokenProfileCard
        {...tokenSource(source, profiles)}
        usage={totals.get(source)}
        deepseek
        balance={{
          ok: true,
          balances: [
            { currency: "CNY", total: "110.00" },
            { currency: "USD", total: "3.5" },
          ],
        }}
      />,
    )
    expect(page.container.textContent).toContain("Solde : 110,00 CNY · 3,5 USD")
  })

  it("shows a prepaid meter only with a specific credit reading", () => {
    const source = "profile/work"
    const usage = {
      model: null,
      effort: null,
      context: null,
      limits: [{ minutes: null, used: 0.32, resetsAt: null, scope: "credit" }],
    }
    const credits = profileCredits([
      { id: "a", task: "Import", source, usage },
      { id: "b", task: "Tests", source: "claude", usage },
    ])
    expect([...credits]).toEqual([[source, 0.32]])
    const page = render(
      <TokenProfileCard
        {...tokenSource(source, [])}
        usage={undefined}
        deepseek
        credit={credits.get(source)}
      />,
    )
    expect(page.container.querySelector(".quota-ring")?.textContent).toBe("32%")
    expect(page.container.textContent).toContain("sur le crédit")
    expect(page.container.textContent).toContain("Crédit prépayé")
    expect(page.container.textContent).toContain("Pas de remise à zéro")
    expect(page.container.querySelector("time")).toBeNull()
  })

  it("keeps a cost empty when only the cumulative counters are available", () => {
    const usage = {
      model: "m",
      effort: null,
      limits: [],
      context: { occupied: 25, capacity: 100 },
      usage: { input: 100_000 },
    }
    const rows = [{ id: "a", task: "Tâche", source: "codex", usage }]
    const page = render(<TokenTable rows={rows} prices={[]} profiles={[]} />)
    const cells = () =>
      [...page.container.querySelectorAll("tbody td")].map((cell) => cell.textContent)
    expect(cells()).toEqual(["Tâche", "100 k", "—", "—", "25 %", "—"])
    page.rerender(<TokenTable rows={rows} prices={[{ model: "m", input: 10 }]} profiles={[]} />)
    expect(cells().at(-1)).toBe("—")
  })
})
