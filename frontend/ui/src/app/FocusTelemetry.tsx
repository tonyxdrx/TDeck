import { agentStats } from "@novadeck/core/agents/stats"
import type { TelemetryReader } from "@novadeck/core/agents/telemetry"
import { useContext, useMemo, useSyncExternalStore } from "react"

import { WorkspaceServicesContext } from "./controller/context"
import { currentContext } from "./selectors"

const noopSubscribe = () => () => {}
const emptyUsage: ReturnType<TelemetryReader["entry"]> = {
  subscribe: noopSubscribe,
  getSnapshot: () => undefined,
}

export const FocusTelemetry = ({
  terminalId,
}: {
  readonly terminalId: string
}): React.JSX.Element => {
  const services = useContext(WorkspaceServicesContext)
  const context = useSyncExternalStore(
    services ? services.workspace.subscribe : noopSubscribe,
    () => (services ? currentContext(services.workspace.getSnapshot()) : ""),
  )
  const usage = useMemo(
    () => (services ? services.backend.telemetry.entry({ context, terminalId }) : emptyUsage),
    [services, context, terminalId],
  )
  const stats = agentStats(useSyncExternalStore(usage.subscribe, usage.getSnapshot))
  const window = stats?.context
  const contextText = window?.share == null ? "—" : `${Math.round(window.share * 100)} %`
  return (
    <span className="focus-header-telemetry">
      contexte {contextText} · {stats?.tokenUsage ?? "—"} jetons
    </span>
  )
}
