import { readChatOfferAnswered, writeChatOfferAnswered } from "@novadeck/core/agents/chat-offer"
import { describe, expect, it } from "vitest"

import { maquetteDemo } from "./maquette"

describe("the maquette demo", () => {
  it("never shows the Agent chat offer over the Notifications corner", () => {
    writeChatOfferAnswered(false)
    maquetteDemo()
    expect(readChatOfferAnswered()).toBe(true)
  })
})
