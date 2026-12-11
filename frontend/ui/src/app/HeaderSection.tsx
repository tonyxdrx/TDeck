import { nextLimitReset, noInbox } from "@novadeck/core/inbox"
import type { Project } from "@novadeck/core/types"
import { memo, useMemo, useState } from "react"

import { transitionWorkspace } from "../layouts/transition"
import { createPinDrop, PinDropContext } from "../projects/pin-drop"
import { PinsBar } from "../projects/PinsBar"
import { arrangeProjects } from "../projects/project-arrangement"
import { nextStatusChange, projectAsks, projectStatuses } from "../projects/project-status"
import { GlowStrip } from "../shell/GlowStrip"
import { WorkspaceHeader } from "../shell/WorkspaceHeader"
import { unreadEnd } from "../terminals/unread-state"
import { themeOfView, viewKeyOf } from "../theme/view-theme"
import { useUiState, useWorkspaceServices, useWorkspaceState } from "./controller/context"
import { useStoreSelector } from "./controller/useStoreSelector"
import { routeUrl } from "./routing"
import { currentState, shallowEqual } from "./selectors"
import { useMoveOn } from "./useTerminalMarks"

// The earlier of two times, either of which may be none.
const soonest = (a: number | undefined, b: number | undefined): number | undefined =>
  a === undefined ? b : b === undefined ? a : Math.min(a, b)

const noIds: readonly string[] = []
const screenOrder = Object.keys(themeOfView)

const sameProjects = (a: readonly Project[], b: readonly Project[]): boolean =>
  a.length === b.length && a.every((project, index) => shallowEqual(project, b[index]))

// The app header wired to the workspace: projects, views, search and preferences, and
// under it the bar of pinned projects.
export const HeaderSection = memo((): React.JSX.Element => {
  const { backend, commands, navigation, ui } = useWorkspaceServices()
  const {
    switchProject,
    openFolder,
    removeProject,
    moveProject,
    stepProject,
    toggleProjectPin,
    pinProjectAt,
    restoreProjectArrangement,
    changeView,
    enterZen,
    setNavigate,
    setSwitcher,
    updatePreferences,
  } = commands
  const projects = useWorkspaceState(
    (workspace) => workspace.projects.map(({ id, name, directory }) => ({ id, name, directory })),
    sameProjects,
  )
  const { activeProjectId, view } = useWorkspaceState(
    (workspace) => ({
      activeProjectId: workspace.activeProjectId,
      view: currentState(workspace).view,
    }),
    shallowEqual,
  )
  const unread = useUiState((state) => state.unread)
  const arrangement = useUiState((state) => state.projectArrangement)
  // What the raw Inbox holds, as the tabs read it, not the landing rule's: its needs and
  // done reports mark the projects as they mark the tabs.
  const items = useStoreSelector((backend.inbox ?? noInbox).state, (state) => state.items)
  // The time the marks are judged by: it moves on as a limit among the items resets, so
  // its project is marked then, and as an agent's wait passes by its grace, so its
  // project's mark clears then. The wait's end is read as a time, so the header renders
  // again only as it changes, not with every change to the projects.
  const [now, setNow] = useState(() => Date.now())
  const waitEndsAt = useWorkspaceState((workspace) => nextStatusChange(workspace.projects, now))
  useMoveOn(soonest(nextLimitReset(items, now), waitEndsAt), setNow)
  // The selectors close over `unread`, the items and the time, so a new one is a new
  // selector and recomputes.
  const statuses = useWorkspaceState(
    (workspace) =>
      projectStatuses(
        workspace.projects,
        (context, id) => unreadEnd(unread, context, id),
        items,
        now,
      ),
    shallowEqual,
  )
  const asks = useWorkspaceState(
    (workspace) =>
      projectAsks(workspace.projects, (context, id) => unreadEnd(unread, context, id), items, now),
    shallowEqual,
  )
  const { zen, enabledViews, appearance, homeTo, screen } = useUiState(
    (state) => ({
      zen: Boolean(state.shell.zen),
      enabledViews: state.preferences.enabledViews,
      appearance: state.preferences.appearance,
      screen: state.location.route.screen,
      homeTo: routeUrl({
        ...state.location.route,
        screen: "workspace",
        view: state.preferences.enabledViews[0]!,
        dialog: null,
      }),
    }),
    shallowEqual,
  )
  // Carries a project dragged out of the switcher's list onto the pins bar.
  const [pinDrop] = useState(() =>
    createPinDrop({
      pin: pinProjectAt,
      current: () => ui.getSnapshot().projectArrangement,
      restore: restoreProjectArrangement,
    }),
  )
  const pins = useMemo(() => arrangeProjects(projects, arrangement).pinned, [projects, arrangement])
  // The switcher's dot leaves out the pins the bar shows.
  const [shownPins, setShownPins] = useState<readonly string[]>(noIds)
  const project = projects.find((item) => item.id === activeProjectId)!
  const select = (id: string): void => {
    const next = projects.find((item) => item.id === id)
    if (next) switchProject(next)
  }
  return (
    <PinDropContext value={pinDrop}>
      {!zen && <GlowStrip />}
      <WorkspaceHeader
        hidden={zen}
        onZen={enterZen}
        screen={viewKeyOf(screen, view)}
        enabledViews={enabledViews}
        appearance={appearance}
        projects={projects}
        project={project}
        statuses={statuses}
        asks={asks}
        arrangement={arrangement}
        onProjectMove={moveProject}
        onProjectStep={stepProject}
        onProjectTogglePin={toggleProjectPin}
        onProjectSelect={select}
        dotIgnores={shownPins}
        onOpenFolder={backend.pickDirectory ? () => void openFolder() : undefined}
        onProjectRemove={removeProject}
        onScreenChange={(id) => {
          const current = viewKeyOf(screen, view)
          if (current === id) return
          const direction = screenOrder.indexOf(id) > screenOrder.indexOf(current) ? 1 : -1
          transitionWorkspace(() => {
            if (id === "home" || id === "quotas") {
              setSwitcher(null)
              setNavigate(false)
              navigation.go({ screen: id })
            } else changeView(id)
          }, direction)
        }}
        onToggleFollowView={() => {
          const preferences = ui.getSnapshot().preferences
          const { followView, theme } = preferences.appearance
          updatePreferences({
            ...preferences,
            appearance: {
              ...preferences.appearance,
              theme: followView ? themeOfView[viewKeyOf(screen, view)] : theme,
              followView: !followView,
            },
          })
        }}
        onThemeSelect={(theme) => {
          const preferences = ui.getSnapshot().preferences
          updatePreferences({
            ...preferences,
            appearance: { ...preferences.appearance, theme, followView: false },
          })
        }}
        homeTo={homeTo}
        onSearch={() => {
          setSwitcher(null)
          navigation.go({ dialog: "search" })
        }}
        onPreferences={() => {
          setSwitcher(null)
          navigation.go({ dialog: "preferences", section: null })
        }}
      />
      <PinsBar
        pins={pins}
        current={project.id}
        statuses={statuses}
        hidden={zen}
        onSelect={select}
        onMove={moveProject}
        onStep={stepProject}
        onUnpin={toggleProjectPin}
        onShown={setShownPins}
      />
    </PinDropContext>
  )
})
