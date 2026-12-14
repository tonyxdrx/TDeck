import { formatTokenTotal } from "@novadeck/core/agents/stats"
import { dailyTokenTotal, tokenDay } from "@novadeck/core/agents/telemetry"
import { isAgentName } from "@novadeck/core/harnesses"
import type { TerminalKey } from "@novadeck/core/port"
import { activeProject } from "@novadeck/core/state"
import { waitingAgents } from "@novadeck/core/terminals/ending"
import { nextWaitingChange } from "@novadeck/core/terminals/waiting"
import type { TerminalMetadata, Workspace } from "@novadeck/core/types"
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"

import { FeedbackButton } from "../feedback/FeedbackButton"
import { FooterHelp } from "../shell/FooterHelp"
import { busiestWindows, percentUsed, QuotaCountdown, windowLabel } from "../shell/quota-display"
import { nothingToCheck, restartCheck, riskKey } from "../shell/restart-check"
import { screens } from "../shell/ScreenSwitch"
import { SubscriptionUsage } from "../shell/SubscriptionUsage"
import { useNow } from "../shell/useNow"
import { WorkspaceFooter } from "../shell/WorkspaceFooter"
import { programIcon } from "../terminals/processes/profiles"
import { useRenderAt } from "../terminals/useRenderAt"
import { themes } from "../theme/themes"
import { appearanceForView, viewKeyOf } from "../theme/view-theme"
import { chatOfferDue, selectedAgentCanChat } from "./chat-offer"
import {
  useFeatureFlag,
  useUiState,
  useWorkspaceServices,
  useWorkspaceState,
} from "./controller/context"
import { useStoreSelector } from "./controller/useStoreSelector"
import { noWorks } from "./files-feed"
import { useQuotaUsage } from "./QuotaUsageProvider"
import { crashLoopQuestion, currentState, shallowEqual } from "./selectors"
import { useTourBusy, useTourOffer } from "./TourProvider"
import { chatViewOn, dismissWhatsNew } from "./ui-store"
import { useBusyTerminals } from "./use-busy-terminals"
import { useOfferNews } from "./use-offer-news"

// Every terminal of every session of every project, in their order: the same array while none
// has changed, so a workspace change elsewhere costs nothing.
const allTerminals = (workspace: Workspace): readonly TerminalMetadata[] =>
  workspace.projects.flatMap((project) =>
    project.history.flatMap((session) => session.state.roster.terminals),
  )
const noTerminals = (): readonly TerminalMetadata[] => none
const none: readonly TerminalMetadata[] = []
const sameTerminals = (a: readonly TerminalMetadata[], b: readonly TerminalMetadata[]): boolean =>
  a.length === b.length && a.every((terminal, index) => terminal === b[index])

const always = (): (() => void) => () => {}

// The footer wired to the workspace's counts and the account's subscriptions.
export const FooterSection = memo((): React.JSX.Element => {
  const { backend, commands, navigation, ui, workspace: store } = useWorkspaceServices()
  const { updates, portable: portableApp } = backend
  // The title of a terminal's window as it is now; none once it has closed.
  const titleOf = useCallback(
    (key: TerminalKey): string | undefined =>
      store
        .getSnapshot()
        .projects.find((project) => project.id === key.projectId)
        ?.history.find((session) => session.id === key.workspaceSessionId)
        ?.state.roster.terminals.find((terminal) => terminal.id === key.terminalId)?.name,
    [store],
  )
  const crashes = useUiState((state) => state.crashLoop)
  // The Help menu is an experimental feature: it shows only while IS_EXPERIMENTAL is on, and
  // where the backend has a tour, which its one item offers.
  const experimental = useFeatureFlag("IS_EXPERIMENTAL")
  const tour = useTourOffer()
  const helpItems = useMemo(
    () => (tour ? [{ value: "tour", label: "Take the tour", onSelect: () => tour.offer() }] : []),
    [tour],
  )
  const offer = useUiState((state) => state.update)
  const portableCardOpen = useUiState((state) => state.portableCardOpen)
  const whatsNew = useUiState((state) => state.whatsNew)
  const sandbox = useUiState((state) => state.sandbox)
  const sandboxOpen = useUiState((state) => state.sandboxOpen)
  const portableState = useUiState((state) => state.portable)
  const portable = portableState?.portable === true
  // A desktop app that can say it is portable has not yet: the sandbox chip waits, so it does not
  // flash on a copy whose install entry replaces it.
  const portablePending = useUiState((state) => state.portable === null) && !!portableApp
  const {
    news,
    settled: newsSettled,
    askAgain,
  } = useOfferNews(portable ? portableApp?.news : undefined, offer)
  // The card coming up asks again for notes a failure that may pass left out.
  const portableShown = useCallback(() => {
    commands.portableCardShown()
    askAgain()
  }, [commands, askAgain])
  // A dialog, the switcher or a question holds the notice back until it is answered.
  const asking = useUiState(
    (state) =>
      state.location.route.dialog !== null ||
      state.closing !== null ||
      state.recent.switcher !== null ||
      crashLoopQuestion(state) > 0,
  )
  const welcome = useSyncExternalStore(
    backend.agents?.welcome.subscribe ?? always,
    () => backend.agents?.welcome.getSnapshot() ?? false,
  )
  // A tour that runs, or whose closing card is up: its spotlight and coach are not a dialog, so
  // the offer, whose Turn on would change how the tour's agent shows, waits until it ends.
  const tourBusy = useTourBusy()
  const chatView = useUiState(chatViewOn)
  const chatOfferAnswered = useUiState((state) => state.chatOfferAnswered)
  const canChat = useWorkspaceState(selectedAgentCanChat, Object.is)
  const chatOfferWanted = chatOfferDue({
    reads: backend.conversations !== undefined,
    chatView,
    answered: chatOfferAnswered,
    welcome,
    canChat,
    touring: tourBusy,
  })
  const murmurState = useSyncExternalStore(backend.murmur?.state.subscribe ?? always, () =>
    backend.murmur?.state.getSnapshot(),
  )
  // A downloaded update the person can restart into now: not a portable copy, which has its
  // own chip, and only from a desktop app that can.
  const restartable = !!updates?.restart && !portable && !portablePending && offer?.kind === "ready"
  // Every terminal of every session, which a restart would do something to; none watched
  // while no update waits, so the footer isn't redrawn for terminals nobody asks about.
  const everyTerminal = useWorkspaceState(restartable ? allTerminals : noTerminals, sameTerminals)
  // The card is up: the runner is asked about shells only then.
  const [restartShown, setRestartShown] = useState(false)
  const { busy, answer, refresh } = useBusyTerminals(
    backend.busyTerminals,
    restartable && restartShown,
  )
  const restartPlan = useMemo(
    () => (restartable ? restartCheck(everyTerminal, busy) : nothingToCheck),
    [restartable, everyTerminal, busy],
  )
  // What the card shows now, for Restart now to compare a fresh read with.
  const shown = useRef({ everyTerminal, restartPlan, answer })
  useEffect(() => {
    shown.current = { everyTerminal, restartPlan, answer }
  })
  // Whether the restart may go on after a fresh read: not when it names work the card did not
  // show, which it then shows, nor when the read failed while the card had no answer yet, which
  // it then says. Anything the card already showed, or could not show, holds nothing back.
  const mayRestart = useCallback(async (): Promise<boolean> => {
    const before = shown.current
    const told = await refresh()
    if (told === undefined) return before.answer !== "pending"
    const after = restartCheck(shown.current.everyTerminal, {
      busy: new Set(told.busy),
      unknown: new Set(told.unknown),
    })
    const seen = new Set(before.restartPlan.risks.map(riskKey))
    return after.risks.every((risk) => seen.has(riskKey(risk)))
  }, [refresh])
  const [appVersion, setAppVersion] = useState<string>()
  useEffect(() => {
    if (!restartable || !backend.version) return undefined
    let current = true
    backend.version().then(
      (known) => {
        if (current) setAppVersion(known)
      },
      () => {},
    )
    return () => {
      current = false
    }
  }, [restartable, backend])
  const zen = useUiState((state) => Boolean(state.shell.zen))
  const navigate = useUiState((state) => state.shell.navigate)
  const { count, running, shellRunning, waiting, asleep, waitingChange, agents, active } =
    useWorkspaceState((workspace) => {
      const { terminals } = currentState(workspace).roster
      const isAgent = ({ process, restoredProcess, profile }: TerminalMetadata): boolean =>
        isAgentName(process) || isAgentName(restoredProcess) || Boolean(profile)
      const agentTerminals = terminals.filter(isAgent)
      const now = Date.now()
      // Agents that ended their turn to wait on something count apart, never as running; a
      // wake-up passing makes one idle again, so the count is read again then.
      const waits = waitingAgents(terminals, now)
      return {
        agents: agentTerminals.length,
        active: agentTerminals.filter(
          (terminal) => terminal.state === "running" && terminal.agent?.working,
        ).length,
        waiting: waits.length,
        asleep: terminals.filter((terminal) => terminal.state === "sleeping").length,
        waitingChange: waits.reduce<number | undefined>((soonest, terminal) => {
          const next = nextWaitingChange(terminal, now)
          return next === undefined || (soonest !== undefined && soonest < next) ? soonest : next
        }, undefined),
        // Windows undocked from a terminal's companion aren't terminals.
        count: terminals.length,
        // Not those that wait, which are counted apart.
        running: terminals.filter((terminal) => terminal.state === "running").length - waits.length,
        // Shells running alongside agents, counted without duplicating agents in `activity`.
        shellRunning: terminals.filter(
          (terminal) => terminal.state === "running" && !isAgent(terminal),
        ).length,
      }
    }, shallowEqual)
  useRenderAt(waitingChange)
  const { accounts, move } = useQuotaUsage()
  const busiest = busiestWindows(accounts)[0]
  const { projectId, directory, selectedTerminal } = useWorkspaceState(
    (workspace) => ({
      projectId: workspace.activeProjectId,
      directory: activeProject(workspace)?.directory,
      selectedTerminal: currentState(workspace).selected,
    }),
    shallowEqual,
  )
  const branch = useStoreSelector(
    backend.works?.state ?? noWorks,
    ({ works }) =>
      (selectedTerminal
        ? works.find((work) => work.projectId === projectId && work.terminalId === selectedTerminal)
        : undefined
      )?.branch ??
      works.find((work) => work.projectId === projectId && work.root === directory)?.branch,
  )
  const day = tokenDay(useNow(1000))
  const dailyTokens = useStoreSelector(backend.telemetry, (telemetry) =>
    dailyTokenTotal(telemetry, day),
  )
  const viewTheme = useUiState(({ location: { route }, preferences }) => {
    const { screen, view } = route
    const { theme, followView } = appearanceForView(preferences.appearance, screen, view)
    const name = themes.find((entry) => entry.id === theme)?.name ?? themes[0].name
    return `Vue ${screens[viewKeyOf(screen, view)].label} · thème ${name}${followView ? " (auto)" : ""}`
  })
  return (
    <WorkspaceFooter
      hidden={zen}
      count={count}
      running={running}
      shellRunning={shellRunning}
      waiting={waiting}
      asleep={asleep}
      navigate={navigate}
      branch={branch}
      activity={
        agents > 0
          ? `${agents} agent${agents === 1 ? "" : "s"} · ${active} actif${active === 1 ? "" : "s"}${dailyTokens !== undefined ? ` · ${formatTokenTotal(dailyTokens)} jetons` : ""}`
          : undefined
      }
      quota={
        busiest && (
          <span>
            {busiest.name} {windowLabel(busiest.window)} · {percentUsed(busiest.window)} %
            {busiest.window.resetsAt !== null && (
              <>
                {" "}
                · <QuotaCountdown at={busiest.window.resetsAt} prefix="" />
              </>
            )}
          </span>
        )
      }
      viewTheme={viewTheme}
      onRetry={crashes > 0 && backend.crashLoop ? commands.retryAfterCrashLoop : undefined}
      // A copy that updates itself shows only its downloads; a portable one, which can't,
      // has its install entry, with the release it is missing.
      progress={updates && !portable ? offer : null}
      restart={
        restartable && updates.restart
          ? {
              offer,
              from: appVersion,
              check: restartPlan,
              answer,
              recheck: mayRestart,
              onShownChange: setRestartShown,
              onRestart: updates.restart,
              onGoTo: (terminalId) => {
                commands.reveal(terminalId)
                // After the move has been through, as the name chip does.
                requestAnimationFrame(() => {
                  const { view } = currentState(store.getSnapshot())
                  commands.setKeyboardFocus({ id: terminalId, view })
                })
              },
              blocked: asking || welcome || sandboxOpen,
            }
          : undefined
      }
      noticeOpen={sandboxOpen}
      // It takes turns with the other notices in its corner: a dialog, the sandbox notice or
      // a portable copy's card (which an installed copy that was updated never has) goes first.
      whatsNew={
        whatsNew && backend.whatsNew
          ? {
              notes: whatsNew,
              blocked: asking || welcome || sandboxOpen || (portable && portableCardOpen),
              onDismiss: () => dismissWhatsNew(backend.whatsNew, ui),
              returnFocus: () => {
                const { selected, view } = currentState(store.getSnapshot())
                if (!selected) return false
                commands.setKeyboardFocus({ id: selected, view })
                return true
              },
            }
          : undefined
      }
      // Agent Chat's one-time offer goes before What's new (WorkspaceFooter.tsx), and waits for
      // the same: a dialog, the sandbox notice or a portable copy's card.
      chatOffer={
        chatOfferWanted
          ? {
              blocked: asking || sandboxOpen || (portable && portableCardOpen),
              onTurnOn: commands.acceptChatOffer,
              onDecline: commands.declineChatOffer,
              returnFocus: () => {
                const { selected, view } = currentState(store.getSnapshot())
                if (!selected) return false
                commands.setKeyboardFocus({ id: selected, view })
                return true
              },
            }
          : undefined
      }
      available={
        updates && !portable && !portablePending && offer?.kind === "available"
          ? {
              version: offer.version,
              onOpenPage: updates.openPage,
              onAllow: offer.allow === true ? updates.allow : undefined,
            }
          : undefined
      }
      portable={
        portable && portableApp
          ? {
              offer: updates ? (offer ?? undefined) : undefined,
              news,
              newsSettled,
              portable: {
                // The install entry covers the sandbox notice a portable copy would show.
                unsandboxed: sandbox !== null && !sandbox.sandboxed,
                onInstall: portableApp.install,
                install:
                  portableState?.portable === true ? portableState.install : { phase: "idle" },
                dataFolder: portableState?.portable === true ? portableState.dataFolder : undefined,
                onDownload: portableApp.openDownload,
                onShowFolder: portableApp.showDataFolder,
              },
              open: portableCardOpen,
              blocked: asking || welcome || sandboxOpen,
              onOpenChange: commands.setPortableCardOpen,
              onShown: portableShown,
              returnFocus: () => {
                const { selected, view } = currentState(store.getSnapshot())
                if (!selected) return false
                commands.setKeyboardFocus({ id: selected, view })
                return true
              },
            }
          : undefined
      }
      murmur={
        backend.murmur && murmurState
          ? {
              state: murmurState,
              actions: backend.murmur,
              blocked: asking || welcome || sandboxOpen || (portable && portableCardOpen),
              returnFocus: () => {
                const { selected, view } = currentState(store.getSnapshot())
                if (selected) commands.setKeyboardFocus({ id: selected, view })
              },
              openAddons: () => navigation.go({ dialog: "preferences", section: "addons" }),
            }
          : undefined
      }
      sandbox={
        sandbox && !sandbox.sandboxed && !portable && !portablePending
          ? {
              fix: sandbox.fix,
              open: sandboxOpen,
              blocked: asking || welcome,
              onOpenChange: commands.setSandboxOpen,
            }
          : undefined
      }
      usage={<SubscriptionUsage accounts={accounts} onMove={move} />}
      feedback={
        backend.feedback && (
          <FeedbackButton feedback={backend.feedback} titleOf={titleOf} iconOf={programIcon} />
        )
      }
      help={experimental && tour && <FooterHelp items={helpItems} />}
    />
  )
})
