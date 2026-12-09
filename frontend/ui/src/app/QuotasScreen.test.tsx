import { accountUsage } from "@novadeck/core/agents/account-usage"
import { hour } from "@novadeck/core/units"
import { render } from "@novadeck/test-kit/render"

import { describe, expect, it } from "../test"
import { quotaProjection, recordQuotaUsage } from "./quota-history"
import { QuotaCards } from "./QuotasScreen"

const now = Date.now()
const usage = (used: number, resetsAt = now + hour) =>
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
    const page = render(<QuotaCards accounts={usage(0.42)} history={new Map()} unavailable={[]} />)
    const cards = [...page.container.querySelectorAll("article")]
    expect(cards.map((card) => card.querySelector("header span")?.textContent)).toEqual([
      "5 h",
      "Fable",
      "Sonnet",
    ])
    expect(cards.map((card) => card.querySelector(".quota-ring")?.getAttribute("style"))).toEqual([
      "--quota-fill: var(--quota-ok); --quota-used: 42%;",
      "--quota-fill: var(--quota-warn); --quota-used: 60%;",
      "--quota-fill: var(--quota-danger); --quota-used: 80%;",
    ])
    expect(cards[0]?.querySelector("time")?.dateTime).toBe(new Date(now + hour).toISOString())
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
    page.rerender(<QuotaCards accounts={[]} history={new Map()} unavailable={[]} />)
    expect(page.container.textContent).toBe("Aucune fenêtre de quota disponible.")
  })
})

describe("quota projection", () => {
  it("waits for three points and starts over at the next reset", () => {
    const first = recordQuotaUsage(new Map(), usage(0.4), now)
    const second = recordQuotaUsage(first, usage(0.5), now + 30_000)
    const third = recordQuotaUsage(second, usage(0.6), now + 60_000)
    expect(quotaProjection([...second.values()][0]!)).toBeUndefined()
    expect(quotaProjection([...third.values()][0]!)).toBeCloseTo(120_000)
    expect(quotaProjection([...third.values()][1]!)).toBeUndefined()
    const reset = recordQuotaUsage(third, usage(0.1, now + 2 * hour), now + hour)
    expect([...reset.values()][0]).toHaveLength(1)
  })
})
