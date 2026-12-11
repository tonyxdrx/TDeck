import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterEach, describe, expect, it, vi } from "vitest"

import { ecbRateFromXml, keepExchangeRate } from "./exchange-rate.js"

const xml = (date: string, rate: string): string => `<gesmes:Envelope><Cube>
  <Cube time='${date}'><Cube currency='USD' rate='${rate}'/>
  <Cube currency='JPY' rate='170.4'/></Cube></Cube></gesmes:Envelope>`

const folders: string[] = []
const cacheFile = async (): Promise<string> => {
  const folder = await mkdtemp(join(tmpdir(), "novadeck-exchange-"))
  folders.push(folder)
  return join(folder, "rate.json")
}
afterEach(async () => {
  await Promise.all(folders.splice(0).map((folder) => rm(folder, { recursive: true, force: true })))
})

type Fetch = Parameters<typeof keepExchangeRate>[1]

describe("BCE exchange rate", () => {
  it("validates the dated USD rate in the daily XML", () => {
    expect(ecbRateFromXml(xml("2026-12-10", "1.17"))).toEqual({
      date: "2026-12-10",
      usdPerEuro: 1.17,
    })
    expect(ecbRateFromXml(xml("2026-02-29", "1.17"))).toBeUndefined()
    expect(ecbRateFromXml(xml("2026-12-10", "0"))).toBeUndefined()
    expect(ecbRateFromXml("<html>Unavailable</html>")).toBeUndefined()
  })

  it("checks once per UTC day and keeps Friday's rate on weekends, offline or on invalid responses", async () => {
    const file = await cacheFile()
    let now = Date.parse("2026-12-11T18:00:00Z")
    const fetch = vi
      .fn<Fetch>()
      .mockImplementationOnce(async () => new Response(xml("2026-12-11", "1.24")))
      .mockImplementationOnce(async () => new Response(xml("2026-12-11", "1.24")))
      .mockRejectedValueOnce(new Error("offline"))
      .mockImplementationOnce(async () => new Response(xml("2026-12-14", "0")))
    const day = () => now
    const read = keepExchangeRate(file, fetch, day)
    const friday = { date: "2026-12-11", usdPerEuro: 1.24 }
    expect(await Promise.all([read(), read()])).toEqual([friday, friday])
    expect(await keepExchangeRate(file, fetch, day)()).toEqual(friday)
    expect(fetch).toHaveBeenCalledTimes(1)
    now = Date.parse("2026-12-12")
    expect(await read()).toEqual(friday)
    now = Date.parse("2026-12-13")
    expect(await read()).toEqual(friday)
    now = Date.parse("2026-12-14")
    expect(await read()).toEqual(friday)
    expect(fetch).toHaveBeenCalledTimes(4)
  })

  it("leaves the rate unavailable on a first offline launch or overlong response", async () => {
    const offline = vi.fn<Fetch>().mockRejectedValue(new Error("offline"))
    expect(await keepExchangeRate(await cacheFile(), offline)()).toBeUndefined()
    const oversized = vi.fn<Fetch>(
      async () => new Response(xml("2026-12-10", "1.17") + " ".repeat(33_000)),
    )
    expect(await keepExchangeRate(await cacheFile(), oversized)()).toBeUndefined()
  })
})
