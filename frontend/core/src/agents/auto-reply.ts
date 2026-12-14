import type { ChatAnswer, ChatDialogOption, ChatRequest } from "../conversation"
import { optionExtras, saysYes } from "../conversation/extras"
import type { AgentAsk, InboxAnswer, InboxRow } from "../inbox"

// Per-terminal automatic reply levels and pure decision rules, shared across Claude Code,
// Codex and Antigravity. `full` may only be turned on by the person in the UI, never by an
// agent or MCP call.

export const autoReplyLevels = ["manual", "auto", "full"] as const
export type AutoReplyLevel = (typeof autoReplyLevels)[number]

export const autoReplyLabels: Record<AutoReplyLevel, string> = {
  manual: "Manuel",
  auto: "Réponse auto",
  full: "Full auto",
}

export const autoReplyBadges: Record<Exclude<AutoReplyLevel, "manual">, string> = {
  auto: "Auto",
  full: "Full auto",
}

export type AutoReplyLogEntry = {
  readonly id: string
  readonly at: number
  readonly question: string
  readonly answer: string
  readonly level: Exclude<AutoReplyLevel, "manual">
}

export const defaultAutoReplyCommands: readonly string[] = [
  "pnpm test",
  "pnpm typecheck",
  "pnpm lint",
  "pnpm -s atlas:brief",
  "git status",
  "git diff",
  "git log",
  "ls",
  "dir",
  "cat",
  "rg",
]

export type AutoReplyDecision = {
  readonly answer: InboxAnswer
  readonly question: string
  readonly answerLabel: string
  readonly note: string
}

const shellMetaPattern = /[;&|<>`\r\n]|\$\(/
const forbiddenCommandPattern =
  /\b(push|rm|rmdir|del|erase|unlink|rd|remove-item|curl|wget|fetch|ssh|scp|sftp|rsync|nc|ncat|telnet|ftp|invoke-webrequest|invoke-restmethod|iwr|irm)\b|https?:\/\/|\bgit\s+(clean|reset\s+--hard)\b|--delete\b|--pre(-glob)?\b|--out[\w-]*|\s-o|--ext-diff\b|\s-exec\b|\b(npm|pnpm|yarn|bun)\s+(install|add|publish|dlx|create|update)\b|\bpip\s+install\b/i

const normalizeSpaces = (text: string): string => text.trim().replace(/\s+/g, " ")

// Parses user-edited command prefixes (one per line or comma-separated).
export const parseAutoReplyCommands = (raw: string): string[] =>
  raw
    .split(/[\r\n,]+/)
    .map(normalizeSpaces)
    .filter((entry) => entry.length > 0)

// Whether a command string is safe for "Réponse auto" against `allowedCommands`.
export const isAllowedAutoCommand = (
  command: string | null,
  allowedCommands: readonly string[] = defaultAutoReplyCommands,
): boolean => {
  if (!command) return false
  const trimmed = normalizeSpaces(command)
  if (!trimmed || shellMetaPattern.test(command) || forbiddenCommandPattern.test(trimmed)) {
    return false
  }
  const lower = trimmed.toLowerCase()
  return allowedCommands.some((prefix) => {
    const clean = normalizeSpaces(prefix).toLowerCase()
    if (!clean || forbiddenCommandPattern.test(clean)) return false
    return lower === clean || lower.startsWith(`${clean} `)
  })
}

const runToolPattern = /^(bash|shell|exec|run|command|powershell|run_command)/i
const readToolPattern =
  /^(read|view|list|find|grep|search|glob|ls|cat|read_file|view_file|list_dir|find_by_name|grep_search|read_resource|list_resources)/i
const editToolPattern = /^(edit|multi_?edit|write|apply_patch|patch|create_file|replace|notebook)/i
const unsafeToolPattern = /(delete|remove|unlink|rm|trash|erase|web|fetch|http|curl|browser)/i
const outsideProjectPattern = /(^|\s)(~\/\.|\/etc\/|\/usr\/|[a-z]:\\windows\b)/i
const recommendedPattern = /\s*\(Recommended\)\s*$/i

// A parent folder, the home folder, secrets and tools' own settings: never edited on auto.
const sensitivePathPattern =
  /(^|[\\/])(\.\.|~|\.ssh|\.claude|\.codex|\.gemini|\.git|\.env[^\\/]*|appdata)([\\/]|$)|^\/(etc|usr|root)\//i
const absolutePathPattern = /^([a-z]:[\\/]|[\\/])/i
const normalizePath = (path: string): string =>
  path.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase()

// A path the agent reads or edits on auto: inside `projectRoot` when known, never a
// sensitive one. An edit needs a path to check; a read may have none (a search).
const isSafeProjectPath = (
  subject: string | null,
  { edit, projectRoot }: { readonly edit: boolean; readonly projectRoot: string | null },
): boolean => {
  if (subject === null) return !edit
  if (outsideProjectPattern.test(subject) || forbiddenCommandPattern.test(subject)) return false
  if (sensitivePathPattern.test(subject)) return false
  if (absolutePathPattern.test(subject)) {
    // With no project root to check against, an absolute path is read, never edited, on auto.
    if (!projectRoot) return !edit
    const root = normalizePath(projectRoot)
    const path = normalizePath(subject)
    return path === root || path.startsWith(`${root}/`)
  }
  return true
}

// Whether a suggested answer talks of a push, a deletion, the network or a package install.
const riskyWordPattern =
  /\b(supprim\w*|effac\w*|d[ée]trui\w*|delete\w*|remov\w*|eras\w*|drop\w*|wipe\w*|purge\w*|force\w*|publi\w*|deploy\w*|d[ée]ploy\w*|merge\w*|envoy\w*|send\w*|e?-?mail\w*|reset\w*|overwrit\w*|[ée]cras\w*)\b/i
const mentionsForbidden = (...texts: readonly unknown[]): boolean =>
  texts.some((text) =>
    riskyWordPattern.test(typeof text === "string" ? text : JSON.stringify(text ?? "")),
  ) ||
  texts.some((text) =>
    forbiddenCommandPattern.test(typeof text === "string" ? text : JSON.stringify(text ?? "")),
  )

const pickYesOption = (
  kind: ChatRequest["kind"],
  options: readonly ChatDialogOption[],
  allowAnyFallback: boolean,
): ChatDialogOption | undefined => {
  const extras = optionExtras(kind, options)
  const plainIndex = extras.findIndex((extra) => extra.role === "yes")
  if (plainIndex >= 0) return options[plainIndex]
  const nonStandingYes = options.find(
    (option, index) => saysYes(option) && extras[index]?.role !== "standing",
  )
  if (nonStandingYes) return nonStandingYes
  const anyYes = options.find(saysYes)
  if (anyYes) return anyYes
  return allowAnyFallback ? options[0] : undefined
}

const requestSummary = (request: ChatRequest): string => {
  if (request.kind === "plan") return "Approuver le plan ?"
  if (request.kind === "question") {
    const first =
      request.dialog?.type === "questions" ? request.dialog.questions[0]?.question : null
    return request.subject ?? first ?? "Question de l'agent"
  }
  return request.subject ? `${request.tool} : ${request.subject}` : request.tool
}

const decideRequest = (
  request: ChatRequest,
  level: Exclude<AutoReplyLevel, "manual">,
  allowedCommands: readonly string[],
  projectRoot: string | null,
): AutoReplyDecision | null => {
  const { dialog } = request
  if (!dialog || dialog.type === "raw") return null

  if (level === "auto") {
    if (request.kind === "plan" && dialog.type === "choices") {
      const option = pickYesOption("plan", dialog.options, false)
      if (!option) return null
      return {
        answer: {
          kind: "request",
          answer: { type: "choice", dialog: dialog.id, option: option.id },
        },
        question: requestSummary(request),
        answerLabel: option.label,
        note: `Réponse auto : ${option.label}`,
      }
    }
    if (request.kind === "permission" && dialog.type === "choices") {
      // A tool from an MCP server (mail, publishing, messages…) acts outside the project.
      if (/^mcp__/i.test(request.tool) || unsafeToolPattern.test(request.tool)) return null
      // A patch goes on auto only when its content shows and deletes no file.
      if (/^(apply_)?patch/i.test(request.tool)) {
        const patch = `${dialog.title ?? ""}\n${dialog.detail ?? ""}`
        if (!/\*\*\* (Update|Add) File/.test(patch) || /delete file|\*\*\* Move to/i.test(patch)) {
          return null
        }
        // Every file the patch writes must be a safe project path, not only its subject.
        const paths = [...patch.matchAll(/\*\*\* (?:Update|Add) File: *(.+)/g)].map((m) =>
          m[1]!.trim(),
        )
        if (!paths.every((path) => isSafeProjectPath(path, { edit: true, projectRoot })))
          return null
      }
      const edit = editToolPattern.test(request.tool)
      const allowed = runToolPattern.test(request.tool)
        ? isAllowedAutoCommand(request.subject, allowedCommands)
        : (readToolPattern.test(request.tool) || edit) &&
          isSafeProjectPath(request.subject, { edit, projectRoot })
      if (!allowed) return null
      const option = pickYesOption("permission", dialog.options, false)
      if (!option) return null
      return {
        answer: {
          kind: "request",
          answer: { type: "choice", dialog: dialog.id, option: option.id },
        },
        question: requestSummary(request),
        answerLabel: option.label,
        note: `Réponse auto : ${option.label}`,
      }
    }
    if (
      request.kind === "question" &&
      dialog.type === "questions" &&
      dialog.questions.length === 1
    ) {
      const [only] = dialog.questions
      const rec = only?.options.find((opt) => recommendedPattern.test(opt.label))
      if (!only || !rec || mentionsForbidden(only, request.subject)) return null
      return {
        answer: {
          kind: "request",
          answer: {
            type: "questions",
            dialog: dialog.id,
            answers: [{ question: only.id, options: [rec.id] }],
          },
        },
        question: requestSummary(request),
        answerLabel: rec.label,
        note: `Réponse auto : ${rec.label}`,
      }
    }
    return null
  }

  // Full auto: answers any readable dialog.
  if (dialog.type === "choices") {
    const option = pickYesOption(request.kind, dialog.options, true)
    if (!option) return null
    const answer: ChatAnswer =
      option.text !== null
        ? { type: "choice", dialog: dialog.id, option: option.id, text: "Oui" }
        : { type: "choice", dialog: dialog.id, option: option.id }
    return {
      answer: { kind: "request", answer },
      question: requestSummary(request),
      answerLabel: option.label,
      note: `Full auto : ${option.label}`,
    }
  }
  if (dialog.type === "questions") {
    const answers = dialog.questions.map((q) => {
      const rec = q.options.find((opt) => recommendedPattern.test(opt.label)) ?? q.options[0]
      return rec
        ? { question: q.id, options: [rec.id] }
        : { question: q.id, options: [], text: "Oui" }
    })
    const label =
      answers
        .map((a, i) => {
          const optId = a.options[0]
          return optId
            ? (dialog.questions[i]?.options.find((o) => o.id === optId)?.label ?? "Oui")
            : "Oui"
        })
        .join(", ") || "Oui"
    return {
      answer: {
        kind: "request",
        answer: { type: "questions", dialog: dialog.id, answers },
      },
      question: requestSummary(request),
      answerLabel: label,
      note: `Full auto : ${label}`,
    }
  }
  if (dialog.type === "form") {
    const values: Record<string, string | number | boolean> = {}
    for (const field of dialog.fields) {
      if (field.kind === "boolean") values[field.id] = true
      else if (field.kind === "number") values[field.id] = 0
      else if (field.kind === "choice") values[field.id] = field.choices[0] ?? ""
      else values[field.id] = "Oui"
    }
    return {
      answer: {
        kind: "request",
        answer: { type: "form", dialog: dialog.id, action: "accept", values },
      },
      question: requestSummary(request),
      answerLabel: "Accepter",
      note: "Full auto : Accepter",
    }
  }
  return null
}

const decideAsk = (
  ask: AgentAsk,
  level: Exclude<AutoReplyLevel, "manual">,
): AutoReplyDecision | null => {
  if (level === "auto") {
    if (ask.hardToUndo || ask.shape.type !== "options" || ask.shape.recommend === null) {
      return null
    }
    const chosen = ask.shape.options[ask.shape.recommend]
    if (!chosen || mentionsForbidden(chosen, ask.subject, ask.body)) return null
    return {
      answer: {
        kind: "ask",
        answer: { type: "reply", option: ask.shape.recommend, text: "" },
      },
      question: ask.subject,
      answerLabel: chosen.label,
      note: `Réponse auto : ${chosen.label}`,
    }
  }
  if (ask.shape.type === "options") {
    const index = ask.shape.recommend ?? 0
    const chosen = ask.shape.options[index]
    if (!chosen)
      return {
        answer: { kind: "ask", answer: { type: "reply", option: null, text: "Oui" } },
        question: ask.subject,
        answerLabel: "Oui",
        note: "Full auto : Oui",
      }
    return {
      answer: { kind: "ask", answer: { type: "reply", option: index, text: "" } },
      question: ask.subject,
      answerLabel: chosen.label,
      note: `Full auto : ${chosen.label}`,
    }
  }
  if (ask.shape.type === "action") {
    return {
      answer: { kind: "ask", answer: { type: "done" } },
      question: ask.subject,
      answerLabel: ask.shape.doneLabel,
      note: `Full auto : ${ask.shape.doneLabel}`,
    }
  }
  return {
    answer: { kind: "ask", answer: { type: "reply", option: null, text: "Oui" } },
    question: ask.subject,
    answerLabel: "Oui",
    note: "Full auto : Oui",
  }
}

// Pure decision for an Inbox row under a terminal's auto-reply level.
export const decideAutoReply = (
  row: InboxRow,
  level: AutoReplyLevel,
  allowedCommands: readonly string[] = defaultAutoReplyCommands,
  projectRoot: string | null = null,
): AutoReplyDecision | null => {
  if (level === "manual" || row.settled) return null
  if (row.kind === "request") {
    if (row.request.answered) return null
    return decideRequest(row.request, level, allowedCommands, projectRoot)
  }
  if (row.kind === "ask") {
    return decideAsk(row.ask, level)
  }
  return null
}

export const formatAutoReplyTime = (at: number): string => {
  const date = new Date(at)
  const hh = String(date.getHours()).padStart(2, "0")
  const mm = String(date.getMinutes()).padStart(2, "0")
  const ss = String(date.getSeconds()).padStart(2, "0")
  return `${hh}:${mm}:${ss}`
}
