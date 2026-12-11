import type { AgentUsage } from "@novadeck/core/types"
import { render } from "@novadeck/test-kit/render"

import { describe, expect, it } from "../test"
import { WorkspaceServicesContext, type WorkspaceServices } from "./controller/context"
import { FocusTelemetry } from "./FocusTelemetry"

const makeServices = (usage: AgentUsage | undefined): WorkspaceServices =>
  ({
    workspace: {
      subscribe: () => () => {},
      getSnapshot: () => ({
        activeProjectId: "p-1",
        projects: [{ id: "p-1", activeSessionId: "s-1" }],
      }),
    },
    backend: {
      telemetry: {
        entry: () => ({
          subscribe: () => () => {},
          getSnapshot: () => usage,
        }),
      },
    },
  }) as unknown as WorkspaceServices

describe("FocusTelemetry", () => {
  it("displays telemetry context percentage when present and em-dash when absent", async () => {
    const withContext = await render(
      <WorkspaceServicesContext
        value={makeServices({
          model: null,
          effort: null,
          context: { occupied: 68, capacity: 100 },
          limits: [],
        })}
      >
        <FocusTelemetry terminalId="t-1" />
      </WorkspaceServicesContext>,
    )
    expect(withContext.container.querySelector(".focus-header-telemetry")?.textContent).toBe(
      "contexte 68 % · — jetons",
    )

    const withoutContext = await render(
      <WorkspaceServicesContext value={makeServices(undefined)}>
        <FocusTelemetry terminalId="t-1" />
      </WorkspaceServicesContext>,
    )
    expect(withoutContext.container.querySelector(".focus-header-telemetry")?.textContent).toBe(
      "contexte — · — jetons",
    )
  })
})
