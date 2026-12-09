import { Dialog } from "@novadeck/toolkit/Dialog"
import { Allotment, LayoutPriority, type AllotmentHandle } from "allotment"
import { PanelRightClose, PanelRightOpen } from "lucide-react"
import { useRef, useState, useSyncExternalStore, type ReactNode } from "react"

import { useDesktop } from "./desktop"

const storageKey = "novadeck.sidebar-width"
const defaultWidth = 220
const minWidth = 180
const maxWidth = 400
const rightQuery = "(min-width: 1100px)"
const rightFits = (): boolean => window.matchMedia(rightQuery).matches
const subscribeRightFits = (notify: () => void): (() => void) => {
  const media = window.matchMedia(rightQuery)
  media.addEventListener("change", notify)
  return () => media.removeEventListener("change", notify)
}

const WorkspaceRight = ({
  children,
  hidden,
}: {
  children: ReactNode
  hidden: boolean
}): React.JSX.Element => {
  const fits = useSyncExternalStore(subscribeRightFits, rightFits)
  const [picked, setPicked] = useState<boolean>()
  const open = picked ?? fits
  const Icon = open ? PanelRightClose : PanelRightOpen
  const label = open ? "Replier le panneau droit" : "Afficher le panneau droit"
  return (
    <div className="workspace-right" hidden={hidden}>
      <button
        type="button"
        className="workspace-right-toggle"
        aria-controls="workspace-right-content"
        aria-expanded={open}
        aria-label={label}
        title={label}
        onClick={() => setPicked(!open)}
      >
        <Icon size={14} aria-hidden="true" />
      </button>
      <div className="workspace-right-content" id="workspace-right-content" hidden={!open}>
        {open && !hidden && children}
      </div>
    </div>
  )
}

const readWidth = (): number => {
  try {
    const stored = Number(localStorage.getItem(storageKey))
    return Number.isFinite(stored) && stored >= minWidth && stored <= maxWidth
      ? stored
      : defaultWidth
  } catch {
    return defaultWidth
  }
}

const WorkspaceLeft = ({
  sidebar,
  collapsed,
  mobileOpen,
  onMobileOpenChange,
  mobileRail,
  mobileLabel,
  mobileWide = false,
  mobileFinalFocusEl,
  children,
}: {
  sidebar: ReactNode
  collapsed: boolean
  mobileOpen: boolean
  onMobileOpenChange: (open: boolean) => void
  mobileRail: ReactNode
  mobileLabel: string
  // The drawer takes the whole width, as the Inbox's list does on a phone.
  mobileWide?: boolean
  mobileFinalFocusEl: () => HTMLElement | null
  children: ReactNode
}): React.JSX.Element => {
  const desktop = useDesktop()
  const [preferred, setPreferred] = useState(readWidth)
  const [width, setWidth] = useState(preferred)
  const container = useRef<HTMLDivElement>(null)
  const panels = useRef<AllotmentHandle>(null)
  const remember = (value: number): void => {
    const next = Math.max(minWidth, Math.min(maxWidth, value))
    setPreferred(next)
    try {
      localStorage.setItem(storageKey, String(next))
    } catch {
      // Resizing still works when browser storage is unavailable.
    }
  }
  const resize = (value: number): void => {
    const available = container.current?.clientWidth ?? 0
    const next = Math.max(minWidth, Math.min(maxWidth, available - 320, value))
    panels.current?.resize([next, available - next])
    remember(next)
  }

  if (!desktop || !sidebar) {
    return (
      <>
        {sidebar && (
          <Dialog
            open={mobileOpen}
            onOpenChange={onMobileOpenChange}
            label={mobileLabel}
            className={`sidebar-drawer fixed top-15 bottom-7 left-0 flex max-w-full ${mobileWide ? "w-full" : "w-[272px]"}`}
            backdropClassName="overlay sidebar-scrim"
            positionerClassName="sidebar-positioner"
            initialFocusEl={() =>
              document.querySelector<HTMLButtonElement>(
                '.sidebar-drawer [data-active="true"] .sidebar-close',
              )
            }
            finalFocusEl={mobileFinalFocusEl}
          >
            {mobileRail}
            {sidebar}
          </Dialog>
        )}
        {children}
      </>
    )
  }

  return (
    <div className="workspace-panels relative min-h-0 min-w-0 flex-1" ref={container}>
      <Allotment
        ref={panels}
        proportionalLayout={false}
        onChange={(sizes) => setWidth(sizes[0] ?? preferred)}
        onDragEnd={(sizes) => remember(sizes[0] ?? preferred)}
        onReset={() => resize(defaultWidth)}
      >
        <Allotment.Pane
          className="workspace-sidebar-pane"
          minSize={minWidth}
          maxSize={maxWidth}
          preferredSize={preferred}
          priority={LayoutPriority.Low}
          visible={!collapsed}
        >
          <div
            className="sidebar-content h-full"
            hidden={collapsed}
            aria-hidden={collapsed}
            inert={collapsed}
          >
            {sidebar}
          </div>
        </Allotment.Pane>
        <Allotment.Pane
          className="workspace-main-pane"
          minSize={320}
          priority={LayoutPriority.High}
        >
          {children}
        </Allotment.Pane>
      </Allotment>
      {!collapsed && (
        <div
          className="sidebar-keyboard-resize pointer-events-none absolute inset-y-0 z-40 w-2 -translate-x-1/2"
          role="separator"
          aria-label="Resize sidebar"
          aria-controls="terminal-sidebar"
          aria-orientation="vertical"
          aria-valuemin={minWidth}
          aria-valuemax={maxWidth}
          aria-valuenow={Math.round(width)}
          tabIndex={0}
          style={{ left: width }}
          onKeyDown={(event) => {
            if (event.ctrlKey || event.metaKey || event.altKey) return
            const increment = event.shiftKey ? 32 : 8
            const target = {
              ArrowLeft: width - increment,
              ArrowRight: width + increment,
              Home: minWidth,
              End: maxWidth,
              Enter: defaultWidth,
            }[event.key]
            if (target === undefined) return
            event.preventDefault()
            resize(target)
          }}
        />
      )}
    </div>
  )
}

export const WorkspacePanels = ({
  right,
  rightHidden = false,
  ...left
}: React.ComponentProps<typeof WorkspaceLeft> & {
  right?: ReactNode
  rightHidden?: boolean
}): React.JSX.Element => (
  <>
    <WorkspaceLeft {...left} />
    {right && <WorkspaceRight hidden={rightHidden}>{right}</WorkspaceRight>}
  </>
)
