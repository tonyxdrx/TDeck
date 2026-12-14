import type { PreferencesValue, Project, ViewMode } from "@novadeck/core/types"
import { TDeckLogo } from "@novadeck/toolkit/TDeckLogo"
import { Tooltip } from "@novadeck/toolkit/Tooltip"
import { Scan, Search, Settings2 } from "lucide-react"
import { useLayoutEffect, useRef, useSyncExternalStore } from "react"
import { Link } from "react-router"

import { currentPlatform, shortcutBindings, workspaceFindShortcut } from "../interaction/shortcuts"
import type { ProjectArrangement } from "../projects/project-arrangement"
import type { ProjectStatus } from "../projects/project-status"
import { WorkspaceSwitcher } from "../projects/WorkspaceSwitcher"
import { themes, type ThemeId } from "../theme/themes"
import { themeOfView, type ViewKey } from "../theme/view-theme"
import { ScreenSwitch } from "./ScreenSwitch"

const iconOnlyQuery = "(max-width: 900px)"
const subscribe = (notify: () => void): (() => void) => {
  const media = window.matchMedia(iconOnlyQuery)
  media.addEventListener("change", notify)
  return () => media.removeEventListener("change", notify)
}
const isIconOnly = (): boolean => window.matchMedia(iconOnlyQuery).matches
const quickThemes = Object.values(themeOfView)

export const WorkspaceHeader = ({
  hidden = false,
  screen,
  enabledViews,
  appearance,
  projects,
  project,
  statuses,
  asks,
  arrangement,
  onProjectMove,
  onProjectStep,
  onProjectTogglePin,
  onProjectSelect,
  onOpenFolder,
  onProjectRemove,
  dotIgnores,
  onScreenChange,
  onToggleFollowView,
  onThemeSelect,
  homeTo,
  onSearch,
  onPreferences,
  onZen,
}: {
  hidden?: boolean
  screen: ViewKey
  enabledViews: ViewMode[]
  appearance: PreferencesValue["appearance"]
  projects: Project[]
  project: Project
  // What each project's terminals show, by its id, where they show anything, and what they
  // ask of the person, where they ask anything, for the switcher's dot.
  statuses: Readonly<Record<string, ProjectStatus>>
  asks: Readonly<Record<string, ProjectStatus>>
  // How the person arranged the projects, and the intents to change it.
  arrangement: ProjectArrangement
  onProjectMove: (id: string, index: number) => void
  onProjectStep: (id: string, by: -1 | 1) => void
  onProjectTogglePin: (id: string) => void
  onProjectSelect: (id: string) => void
  // Absent where no folder can be opened; the switcher then shows it disabled.
  onOpenFolder?: (() => void) | undefined
  onProjectRemove?: ((id: string) => void) | undefined
  // The pinned projects the bar shows, which the switcher's dot leaves out.
  dotIgnores: readonly string[]
  onScreenChange: (screen: ViewKey) => void
  onToggleFollowView: () => void
  onThemeSelect: (theme: ThemeId) => void
  homeTo: string
  onSearch: () => void
  onPreferences: () => void
  onZen: () => void
}): React.JSX.Element => {
  const header = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const element = header.current
    if (hidden || !element) return

    const root = element.ownerDocument.documentElement
    const measure = (): void => {
      root.style.setProperty(
        "--workspace-header-bottom",
        `${element.getBoundingClientRect().bottom}px`,
      )
    }
    measure()
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measure)
    observer?.observe(element, { box: "border-box" })
    return () => {
      observer?.disconnect()
      root.style.removeProperty("--workspace-header-bottom")
    }
  }, [hidden])

  const iconOnly = useSyncExternalStore(subscribe, isIconOnly)
  const searchShortcut = (
    currentPlatform() === "mac" ? shortcutBindings("mac").find : workspaceFindShortcut()
  ).display.join(" ")
  return (
    <header
      ref={header}
      hidden={hidden}
      inert={hidden}
      aria-hidden={hidden}
      className="app-header skin"
    >
      <div className="header-workspace flex min-w-0 items-center">
        <Link to={homeTo} className="brand flex shrink-0 items-center" aria-label="Accueil TDeck">
          <TDeckLogo />
        </Link>
        <WorkspaceSwitcher
          compact
          projects={projects}
          current={project}
          statuses={statuses}
          asks={asks}
          arrangement={arrangement}
          onSelect={onProjectSelect}
          onMove={onProjectMove}
          onStep={onProjectStep}
          onTogglePin={onProjectTogglePin}
          onOpenFolder={onOpenFolder}
          onRemove={onProjectRemove}
          dotIgnores={dotIgnores}
        />
      </div>
      <ScreenSwitch
        screen={screen}
        enabledViews={enabledViews}
        compact={iconOnly}
        onChange={onScreenChange}
      />
      <div className="header-actions">
        <Tooltip content={`Zen · ${shortcutBindings().zen.display.join(" ")}`}>
          <button
            data-workspace-zen-enter
            className="icon-button zen-enter"
            aria-label="Passer en mode Zen"
            onClick={onZen}
          >
            <Scan size={16} />
          </button>
        </Tooltip>
        <Tooltip content={`Préférences · ${shortcutBindings().preferences.display.join(" ")}`}>
          <button
            className="icon-button"
            onClick={onPreferences}
            aria-label="Préférences de l'espace de travail"
          >
            <Settings2 size={16} />
          </button>
        </Tooltip>
        <Tooltip content={`Rechercher · ${searchShortcut}`} disabled={!iconOnly}>
          <button
            className="icon-button header-search"
            aria-label="Rechercher un terminal"
            onClick={onSearch}
          >
            <Search size={14} />
            <span>Session, fichier, skill, commande…</span>
            <kbd className="hint">{searchShortcut}</kbd>
          </button>
        </Tooltip>
        <button
          type="button"
          className="header-theme-auto"
          aria-pressed={appearance.followView}
          onClick={onToggleFollowView}
        >
          Thème auto
        </button>
        <div className="header-theme-choices" role="group" aria-label="Thème fixe">
          {quickThemes.map((id) => {
            const name = themes.find((theme) => theme.id === id)?.name ?? id
            return (
              <Tooltip key={id} content={name}>
                <button
                  type="button"
                  className="header-theme-choice"
                  data-theme-choice={id}
                  aria-label={name}
                  aria-pressed={!appearance.followView && appearance.theme === id}
                  onClick={() => onThemeSelect(id)}
                />
              </Tooltip>
            )
          })}
        </div>
      </div>
    </header>
  )
}
