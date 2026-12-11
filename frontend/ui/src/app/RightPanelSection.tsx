import { dailyTokenTotal, tokenDay } from "@novadeck/core/agents/telemetry"
import { useMemo } from "react"
import { Link } from "react-router"

import { useInboxOpener } from "../inbox/InboxProvider"
import { GraphifySection } from "../shell/GraphifySection"
import { RightPanel } from "../shell/RightPanel"
import { useNow } from "../shell/useNow"
import { viewKeyOf } from "../theme/view-theme"
import { useUiState, useWorkspaceServices, useWorkspaceState } from "./controller/context"
import { useStoreSelector } from "./controller/useStoreSelector"
import { noWorks, sameWorks } from "./files-feed"
import { deriveChangedFiles } from "./home-state"
import { useQuotaUsage } from "./QuotaUsageProvider"
import { routeUrl } from "./routing"
import { currentState } from "./selectors"

export const RightPanelSection = (): React.JSX.Element => {
  const { backend, landing } = useWorkspaceServices()
  const { accounts } = useQuotaUsage()
  const day = tokenDay(useNow(1000))
  const tokens = useStoreSelector(backend.telemetry, (telemetry) => dailyTokenTotal(telemetry, day))
  const projectId = useWorkspaceState((workspace) => workspace.activeProjectId)
  const view = useWorkspaceState((workspace) => currentState(workspace).view)
  const screen = useUiState(({ location }) => location.route.screen)
  const works = useStoreSelector(backend.works?.state ?? noWorks, (state) => state.works, sameWorks)
  const changedFiles = useMemo(() => deriveChangedFiles(works, projectId), [works, projectId])
  const notifications = useStoreSelector(landing.inbox.state, (state) => state.items)
  const open = useInboxOpener()
  const to = useUiState(({ location }) =>
    routeUrl({
      ...location.route,
      screen: "quotas",
      dialog: null,
      section: null,
    }),
  )
  return (
    <RightPanel
      accounts={accounts}
      screen={viewKeyOf(screen, view)}
      tokens={tokens}
      graphify={
        <GraphifySection
          {...(backend.graphify ? { client: backend.graphify } : {})}
          changedFiles={changedFiles}
        />
      }
      details={<Link to={to}>Détails ›</Link>}
      notifications={notifications}
      openNotification={open && ((id) => open((rows) => rows.find((row) => row.id === id)))}
    />
  )
}
