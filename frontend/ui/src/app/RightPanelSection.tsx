import { Link } from "react-router"

import { useInboxOpener } from "../inbox/InboxProvider"
import { RightPanel } from "../shell/RightPanel"
import { useUiState, useWorkspaceServices } from "./controller/context"
import { useStoreSelector } from "./controller/useStoreSelector"
import { useQuotaUsage } from "./QuotaUsageProvider"
import { routeUrl } from "./routing"

export const RightPanelSection = (): React.JSX.Element => {
  const { landing } = useWorkspaceServices()
  const { accounts } = useQuotaUsage()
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
      details={<Link to={to}>Détails ›</Link>}
      notifications={notifications}
      openNotification={open && ((id) => open((rows) => rows.find((row) => row.id === id)))}
    />
  )
}
