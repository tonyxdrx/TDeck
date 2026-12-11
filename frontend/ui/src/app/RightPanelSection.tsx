import { dailyTokenTotal, tokenDay, tokenTotal } from "@novadeck/core/agents/telemetry"
import { tokensInPeriod } from "@novadeck/core/agents/token-history"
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
import { tokenSource } from "./quota-tokens"
import { useQuotaUsage, useTokenHistory } from "./QuotaUsageProvider"
import { routeUrl } from "./routing"
import { currentState } from "./selectors"

export const RightPanelSection = (): React.JSX.Element => {
  const { backend, landing } = useWorkspaceServices()
  const { accounts } = useQuotaUsage()
  const now = useNow(1000)
  const day = tokenDay(now)
  const tokens = useStoreSelector(backend.telemetry, (telemetry) => dailyTokenTotal(telemetry, day))
  const buckets = useTokenHistory()
  const profiles = useUiState((state) => state.aiProfiles)
  const tokenBudget = useUiState((state) => state.preferences.dailyTokenBudget)
  const { tokenSegments, tokenHourly } = useMemo(() => {
    const { columns, totals } = tokensInPeriod(buckets, now, 1)
    const entries = [...totals].flatMap(([source, usage]) => {
      const count = tokenTotal(usage)
      return count && count > 0 ? [{ source, count }] : []
    })
    const sum = entries.reduce((acc, item) => acc + item.count, 0)
    const segments =
      sum > 0
        ? entries.map(({ source, count }) => {
            const { name, style } = tokenSource(source, profiles)
            return { id: source, label: name, share: (count / sum) * 100, style }
          })
        : []
    const hourly = columns.map(({ sources }) =>
      [...sources.values()].reduce((acc, usage) => acc + (tokenTotal(usage) ?? 0), 0),
    )
    return { tokenSegments: segments, tokenHourly: hourly }
  }, [buckets, now, profiles])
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
      tokenSegments={tokenSegments}
      tokenBudget={tokenBudget}
      tokenHourly={tokenHourly}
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
