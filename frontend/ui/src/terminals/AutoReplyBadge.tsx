import {
  autoReplyBadges,
  autoReplyLabels,
  autoReplyLevels,
  formatAutoReplyTime,
  type AutoReplyLevel,
  type AutoReplyLogEntry,
} from "@novadeck/core/agents/auto-reply"
import { Tooltip } from "@novadeck/toolkit/Tooltip"
import { History, Square } from "lucide-react"
import { useState } from "react"

export type AutoReplyControls = {
  readonly level: AutoReplyLevel
  readonly logs: readonly AutoReplyLogEntry[]
  readonly onSelectLevel: (level: AutoReplyLevel) => void
  readonly onStop: () => void
}

// Badge « Auto » / « Full auto », bouton Stop 1 clic → Manuel, et journal du terminal.
export const AutoReplyBadge = ({
  level,
  logs,
  onSelectLevel,
  onStop,
}: AutoReplyControls): React.JSX.Element | null => {
  const [open, setOpen] = useState(false)
  if (level === "manual" && logs.length === 0) return null

  return (
    <span
      className="terminal-auto-reply relative inline-flex shrink-0 items-center gap-1 nodrag nopan"
      data-auto-reply={level}
    >
      {level !== "manual" && (
        <>
          <Tooltip
            content={`Mode ${autoReplyLabels[level]} · Cliquer pour régler ou voir le journal`}
          >
            <button
              type="button"
              className="terminal-auto-badge"
              data-auto-level={level}
              aria-expanded={open}
              onClick={(event) => {
                event.stopPropagation()
                setOpen((prev) => !prev)
              }}
            >
              {autoReplyBadges[level]}
            </button>
          </Tooltip>
          <Tooltip content="Repasser en Manuel">
            <button
              type="button"
              className="terminal-auto-stop"
              aria-label="Arrêter le mode auto"
              onClick={(event) => {
                event.stopPropagation()
                onStop()
                setOpen(false)
              }}
            >
              <Square size={9} fill="currentColor" aria-hidden />
              <span>Stop</span>
            </button>
          </Tooltip>
        </>
      )}
      {level === "manual" && logs.length > 0 && (
        <Tooltip content="Journal des validations automatiques">
          <button
            type="button"
            className="terminal-auto-journal-trigger"
            aria-label={`Journal auto (${logs.length})`}
            aria-expanded={open}
            onClick={(event) => {
              event.stopPropagation()
              setOpen((prev) => !prev)
            }}
          >
            <History size={11} aria-hidden />
            <span>{logs.length}</span>
          </button>
        </Tooltip>
      )}
      {open && (
        <div
          className="terminal-auto-popover"
          role="dialog"
          aria-label="Mode auto et journal du terminal"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="terminal-auto-popover-levels" role="group" aria-label="Niveau de réponse">
            {autoReplyLevels.map((option) => (
              <button
                key={option}
                type="button"
                className="terminal-auto-level-btn"
                aria-pressed={level === option}
                onClick={() => {
                  onSelectLevel(option)
                  if (option === "manual" && logs.length === 0) setOpen(false)
                }}
              >
                {autoReplyLabels[option]}
              </button>
            ))}
          </div>
          <div className="terminal-auto-log-list">
            {logs.length === 0 ? (
              <p className="terminal-auto-log-empty">
                Aucune validation automatique pour l'instant.
              </p>
            ) : (
              logs.toReversed().map((entry) => (
                <div key={entry.id} className="terminal-auto-log-entry">
                  <span className="terminal-auto-log-time">{formatAutoReplyTime(entry.at)}</span>
                  <span className="terminal-auto-log-question">{entry.question}</span>
                  <span className="terminal-auto-log-answer">→ {entry.answer}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </span>
  )
}
