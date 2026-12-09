import { createDemoGraphify, graphifyGroups } from "./graphify"
import { describe, expect, it } from "./test"
import type { DemoActionContext } from "./types"

const dummyContext = (): DemoActionContext => ({
  target: "selected",
  harness: "claude",
  selected: () => undefined,
  select: () => {},
  addTerminal: () => ({ projectId: "p", workspaceSessionId: "s", terminalId: "t" }),
  addInBackground: () => ({ projectId: "p", workspaceSessionId: "s", terminalId: "t" }),
  startFresh: () => {},
  dispatch: undefined,
  workspace: () => undefined,
  note: () => {},
  crash: () => {},
})

describe("demo graphify", () => {
  it("switches between disconnected, connected, and error states via debug actions", async () => {
    const client = createDemoGraphify()
    expect(client.state.getSnapshot().status).toBe("unconfigured")

    const [group] = graphifyGroups(client)
    expect(group?.section).toBe("App")
    expect(group?.title).toBe("Graphify")

    const context = dummyContext()
    await group?.actions.find((a) => a.label === "Connected")?.run(context)
    expect(client.state.getSnapshot().status).toBe("connected")

    await group?.actions.find((a) => a.label === "Error")?.run(context)
    expect(client.state.getSnapshot()).toEqual({
      status: "error",
      message: "Serveur Graphify injoignable",
    })

    await group?.actions.find((a) => a.label === "Disconnected")?.run(context)
    expect(client.state.getSnapshot()).toEqual({ status: "unconfigured" })
  })
})
