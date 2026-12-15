import { returnedBy, type SendResult } from "@novadeck/core/conversation"
import type { Tile } from "@novadeck/core/types"
import { Shown, useShown } from "@novadeck/toolkit/shown"
import { useCallback, useMemo, useState, type ReactNode } from "react"

import type { TerminalLayoutControls } from "../../terminals/WindowShell"
import { backgroundPointerHandlers } from "../background"
import { useStaggeredEntry } from "../staggered-entry"
import { useTerminalVisibility } from "../useTerminalVisibility"
import { keptTerminals } from "./kept"
import {
  agentKindOf,
  agentTitlePrefix,
  takesPrompt,
  vignetteAgentLabel,
  vignetteStatusOf,
} from "./vignettes"

// Focus offers its windows no layout controls; one object for all, so a window whose
// terminal didn't change skips rendering again.
const controls: TerminalLayoutControls = {}

export const Focus = ({
  terminals,
  displayed,
  session = "",
  onSelect,
  onSend,
  render,
  profileName,
}: {
  terminals: readonly Tile[]
  displayed: string
  // The session shown: a draft is for its terminal there, as ids repeat between sessions.
  session?: string
  onSelect: (id: string) => void
  onSend?: ((id: string, text: string) => Promise<SendResult | void>) | undefined
  render: (terminal: Tile, controls: TerminalLayoutControls) => ReactNode
  profileName?: (id: string) => string | undefined
}): React.JSX.Element => {
  const entry = useStaggeredEntry<HTMLDivElement>(
    ":scope > .focus-frame, :scope > .focus-vignettes > button",
  )
  const hidden = useMemo(
    () => Object.fromEntries(terminals.map((terminal) => [terminal.id, terminal.id !== displayed])),
    [terminals, displayed],
  )
  const removed = useTerminalVisibility(hidden)
  // Shown only while Focus itself is.
  const shown = useShown()
  const ids = useMemo(() => terminals.map((terminal) => terminal.id), [terminals])
  const [kept, setKept] = useState<readonly string[]>(() => [displayed])
  const keeping = keptTerminals(kept, displayed, ids)
  if (keeping !== kept) setKept(keeping)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [failure, setFailure] = useState<{ readonly key: string; readonly message: string }>()
  const [sending, setSending] = useState(false)
  const draftKey = `${session}/${displayed}`
  const displayedTile = terminals.find((terminal) => terminal.id === displayed)
  const displayedAgent = displayedTile ? agentKindOf(displayedTile) : undefined
  const displayedPrefix = displayedTile
    ? agentTitlePrefix(displayedTile, displayedAgent)
    : undefined
  const showPrompt = Boolean(displayedTile && takesPrompt(displayedTile) && onSend)
  const draft = drafts[draftKey] ?? ""

  const submitPrompt = useCallback(async () => {
    const trimmed = draft.trim()
    if (!trimmed || !onSend || sending) return
    const keep = (text: string): void => setDrafts((prev) => ({ ...prev, [draftKey]: text }))
    setSending(true)
    setFailure(undefined)
    try {
      const result = await onSend(displayed, trimmed)
      // Words the message took out of the agent's box to go are the person's still.
      keep(result?.returned ?? "")
    } catch (error) {
      const returned = returnedBy(error)
      keep(returned ? `${returned} ${trimmed}` : trimmed)
      setFailure({
        key: draftKey,
        message: error instanceof Error ? error.message : "La consigne n'est pas partie.",
      })
    } finally {
      setSending(false)
    }
  }, [displayed, draft, draftKey, onSend, sending])

  return (
    <div
      ref={entry}
      data-workspace-viewport
      className="focus-stage relative flex min-h-0 flex-1 flex-col overflow-clip workspace-background"
      {...backgroundPointerHandlers}
      tabIndex={-1}
      onPointerDownCapture={(event) => {
        if ((event.target as Element).closest("[data-terminal]")) onSelect(displayed)
      }}
      onFocusCapture={(event) => {
        if ((event.target as Element).closest("[data-terminal]")) onSelect(displayed)
      }}
    >
      <div className="workspace-dots absolute inset-0 canvas-grid" aria-hidden="true" />
      <div className="workspace-dots absolute inset-0 canvas-grid-spotlight" aria-hidden="true" />
      <div
        className="focus-frame relative flex min-h-0 flex-1 flex-col"
        data-agent={displayedAgent}
        data-agent-prefix={displayedPrefix}
      >
        <span className="focus-corner focus-corner-tl is-live" aria-hidden="true" />
        <span className="focus-corner focus-corner-tr is-live" aria-hidden="true" />
        <span className="focus-corner focus-corner-bl is-live" aria-hidden="true" />
        <span className="focus-corner focus-corner-br is-live" aria-hidden="true" />
        <div className="focus-terminals relative min-h-0 flex-1">
          {/* Once hidden, a terminal Focus keeps is parked out of sight instead of unmounting. */}
          {terminals
            .filter((terminal) => !removed[terminal.id] || keeping.includes(terminal.id))
            .map((terminal) => (
              <div
                key={terminal.id}
                className="terminal-visibility absolute inset-0 data-[hiding=false]:z-1"
                data-hiding={hidden[terminal.id]}
                data-parked={removed[terminal.id] || undefined}
                aria-hidden={hidden[terminal.id]}
                inert={hidden[terminal.id]}
              >
                <Shown value={shown && !hidden[terminal.id]}>{render(terminal, controls)}</Shown>
              </div>
            ))}
        </div>
        {showPrompt && (
          <form
            className="focus-prompt"
            onSubmit={(event) => {
              event.preventDefault()
              void submitPrompt()
            }}
          >
            <span className="focus-prompt-chevron" aria-hidden="true">
              ❯
            </span>
            <input
              type="text"
              className="focus-prompt-input"
              aria-label="Consigne pour l'agent"
              placeholder="Écris une consigne…"
              value={draft}
              readOnly={sending}
              aria-busy={sending}
              onChange={(event) => {
                const value = event.target.value
                setDrafts((prev) => ({ ...prev, [draftKey]: value }))
              }}
            />
            {failure?.key === draftKey && (
              <span role="alert" className="focus-prompt-failure">
                {failure.message}
              </span>
            )}
          </form>
        )}
      </div>
      {terminals.length > 0 && (
        <nav className="focus-vignettes" aria-label="Agents en Focus">
          {terminals.map((terminal) => {
            const isSelected = terminal.id === displayed
            const agent = agentKindOf(terminal)
            return (
              <button
                key={terminal.id}
                type="button"
                className="focus-vignette lift"
                data-agent={agent}
                data-selected={isSelected || undefined}
                aria-pressed={isSelected}
                onClick={() => onSelect(terminal.id)}
              >
                <span className="focus-vignette-name">
                  {vignetteAgentLabel(terminal, agent, profileName)}
                </span>
                <span className="focus-vignette-sep" aria-hidden="true">
                  {" · "}
                </span>
                <span className="focus-vignette-status">{vignetteStatusOf(terminal)}</span>
              </button>
            )
          })}
        </nav>
      )}
    </div>
  )
}
