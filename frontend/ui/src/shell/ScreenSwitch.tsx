import type { ViewMode } from "@novadeck/core/types"
import { SegmentGroup } from "@novadeck/toolkit/SegmentGroup"
import { views } from "@novadeck/toolkit/views"
import { ChartNoAxesColumn, House } from "lucide-react"

import type { ViewKey } from "../theme/view-theme"

export const screens = {
  home: { label: "Accueil", icon: House },
  grid: { ...views.grid, label: "Grille" },
  focus: views.focus,
  canvas: views.canvas,
  quotas: { label: "Quotas", icon: ChartNoAxesColumn },
} as const

const order = ["home", "grid", "focus", "canvas", "quotas"] as const

export const ScreenSwitch = ({
  screen,
  enabledViews,
  compact,
  onChange,
}: {
  screen: ViewKey
  enabledViews: readonly ViewMode[]
  compact: boolean
  onChange: (screen: ViewKey) => void
}): React.JSX.Element => {
  const enabled = order.filter(
    (id) => id === "home" || id === "quotas" || enabledViews.includes(id),
  )

  return (
    <div data-workspace-view-switch data-tour="views">
      <SegmentGroup
        label="Vues de l'espace de travail"
        tooltips={compact}
        className="view-switch header-screen-switch"
        itemClassName="header-screen-choice"
        items={enabled.map((id) => {
          const { label, icon: Icon } = screens[id]
          return {
            value: id,
            label,
            icon: <Icon size={14} strokeWidth={1.6} aria-hidden="true" />,
          }
        })}
        indicatorClassName="view-switch-indicator header-screen-indicator"
        value={screen}
        onValueChange={(value) => {
          const next = enabled.find((id) => id === value)
          if (next) onChange(next)
        }}
      />
    </div>
  )
}
