import { MURMUR_NAME } from "@novadeck/core/addons/murmur"
import { defaultAutoReplyCommands, parseAutoReplyCommands } from "@novadeck/core/agents/auto-reply"
import type { ExchangeRate } from "@novadeck/core/desktop/exchange-rate"
import { personalBuild } from "@novadeck/core/desktop/update"
import type { ForgeName } from "@novadeck/core/forges"
import type { AgentName } from "@novadeck/core/harnesses"
import type { NoticeSound } from "@novadeck/core/sounds"
import { viewModes } from "@novadeck/core/state"
import type { PreferencesValue, ViewMode } from "@novadeck/core/types"
import { Checkbox } from "@novadeck/toolkit/Checkbox"
import { Dialog } from "@novadeck/toolkit/Dialog"
import { SegmentGroup } from "@novadeck/toolkit/SegmentGroup"
import { Select } from "@novadeck/toolkit/Select"
import { Switch } from "@novadeck/toolkit/Switch"
import { Tabs, TabList, Tab, TabPanel } from "@novadeck/toolkit/Tabs"
import { brandName } from "@novadeck/toolkit/TDeckLogo"
import { views } from "@novadeck/toolkit/views"
import { MessagesSquare, SquareTerminal, X } from "lucide-react"
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react"

import { shortcutGroups } from "../interaction/keymap"
import { currentPlatform } from "../interaction/shortcuts"
import { soundChoiceOf, soundInEffect, soundName, sounds } from "../sounds"
import { themes, type ThemeEntry, type ThemeId } from "../theme/themes"
import { AddonRow } from "./addon-parts"
import { agentsExplanation, type AgentSwitch } from "./agent-switches"
import { AgentSwitches } from "./AgentSwitches"
import { forgesExplanation, type ForgeSwitch } from "./forge-switches"
import { ForgeSwitches } from "./ForgeSwitches"
import { murmurDescription } from "./murmur-addon"
import { MurmurAddon, type MurmurAddonValue } from "./MurmurAddon"
import {
  PersonalSettingsPanel,
  type AiProfilesValue,
  type BureauPreferenceValue,
  type PersonalSettingsValue,
} from "./PersonalSettings"
import {
  preferencesTabs,
  settingRowClasses,
  settingsCardClasses,
  versionText,
  type PreferencesTab,
} from "./settings"
import { TokenPrices } from "./TokenPrices"
import { UninstallApp, type UninstallValue } from "./UninstallApp"
import { VoiceInput, type VoiceAddon } from "./VoiceInput"

const themeItems = themes.map(({ id, name }) => ({ label: name, value: id }))
const schemeItems = [
  { label: "Système", value: "system" },
  { label: "Clair", value: "light" },
  { label: "Sombre", value: "dark" },
] as const
const schemeNames = { light: "clair", dark: "sombre" } as const
const viewLabels: Record<ViewMode, string> = { focus: "Focus", grid: "Grille", canvas: "Canvas" }
// How long an idle agent runs before it is stopped, in minutes; null for never.
const idleChoices = [
  { label: "Désactivé", value: "off" },
  { label: "15 minutes", value: "15" },
  { label: "30 minutes", value: "30" },
  { label: "1 heure", value: "60" },
  { label: "4 heures", value: "240" },
]

// How agents show: in the chat, or as the terminal.
const agentPresentations = [
  { chatView: true, label: "Chat", icon: MessagesSquare },
  { chatView: false, label: "Terminal", icon: SquareTerminal },
] as const

const fontSizes = [12, 13, 15].map((size) => ({ label: `${size}px`, value: String(size) }))

// Section titles match the sidebar's panel titles.
const sectionTitleClasses = "section-label m-0 text-label font-medium"
// A group inside a section, as Layout's two sets of choices.
const groupTitleClasses = "text-body font-medium"
const sectionDescriptionClasses = "settings-description m-0 mt-1.5 text-control leading-5"
const panelClasses =
  "preferences-panel col-start-1 row-start-1 flex flex-col gap-6 px-6 py-5 data-[state=open]:visible data-[state=open]:opacity-100 data-[state=closed]:invisible data-[state=closed]:pointer-events-none data-[state=closed]:opacity-0 max-[480px]:px-4"

// The switch of an agent in the Agents section, or its Install where it isn't installed, where
// the page has it.
const agentSwitch = (agent: AgentName): HTMLElement | null =>
  document
    .getElementById(`agent-${agent}`)
    ?.closest("li")
    ?.querySelector<HTMLElement>("[role=switch], [data-agent-install]") ?? null

// A titled group of settings; the title names the region unless a label is given.
const Section = ({
  title,
  description,
  label,
  children,
}: {
  title: string
  description?: ReactNode
  label?: string
  children: ReactNode
}): React.JSX.Element => {
  const id = `preferences-${title.toLowerCase().replaceAll(" ", "-")}`
  return (
    <section
      className="flex flex-col gap-2.5"
      {...(label ? { "aria-label": label } : { "aria-labelledby": id })}
    >
      <header className="px-0.5">
        <h3 id={id} className={sectionTitleClasses}>
          {title}
        </h3>
        {description && <p className={sectionDescriptionClasses}>{description}</p>}
      </header>
      {children}
    </section>
  )
}

// A setting's name and what it does, beside its control.
const SettingText = ({
  id,
  label,
  description,
  descriptionId,
}: {
  id: string
  label: string
  description: string
  descriptionId: string
}): React.JSX.Element => (
  <span className="flex min-w-0 flex-col gap-1">
    <span id={id}>{label}</span>
    <span id={descriptionId} className="settings-description text-control leading-5">
      {description}
    </span>
  </span>
)

// Brings the open tab into view once the dialog's content is there, and when the tab changes:
// on a phone the list scrolls, and the tab a URL names may be out of sight. The dialog mounts
// its content only once it opens, so this stands inside it, not in the dialog's own component.
const TabInView = ({
  tab,
  within,
}: {
  tab: string
  within: RefObject<HTMLDivElement | null>
}): null => {
  useEffect(() => {
    within.current
      ?.querySelector<HTMLElement>(`[role="tab"][id$="-${tab}"]`)
      ?.scrollIntoView?.({ block: "nearest", inline: "nearest" })
  }, [tab, within])
  return null
}

// The list's value for a wait; none for one the list lacks.
const idleChoice = (minutes: number | null): string => {
  const value = minutes === null ? "off" : String(minutes)
  return idleChoices.some((choice) => choice.value === value) ? value : ""
}

export const Preferences = ({
  open,
  value,
  onChange,
  onClose,
  onExitComplete,
  tab,
  onTabChange,
  focusAgent = null,
  onFocusedAgent,
  transcripts,
  hibernation,
  worktrees,
  forges,
  agents,
  voice,
  murmur,
  experimental,
  version,
  logs,
  uninstall,
  personal,
  aiProfiles,
  automaticExchangeRate,
  bureau,
  notices = false,
  systemSounds = false,
  hearSound,
  chat = false,
}: {
  open: boolean
  // The tab to show; null for none named, which opens Agents where the backend has it, else General.
  tab: PreferencesTab | null
  onTabChange: (tab: PreferencesTab) => void
  // An agent whose switch to bring into view and focus once the dialog is open, where the
  // person came from a row that needs it connected; `onFocusedAgent` says it was done.
  focusAgent?: AgentName | null
  onFocusedAgent?: () => void
  value: PreferencesValue
  onChange: (value: PreferencesValue) => void
  onClose: () => void
  onExitComplete?: () => void
  // Whether terminals' screens are kept to show again when they restore; absent where
  // the backend keeps none.
  transcripts?: {
    readonly enabled: boolean
    // False where nothing can keep them encrypted: the switch shows off and cannot change.
    readonly available: boolean
    readonly onChange: (enabled: boolean) => void
  }
  // After how many idle minutes an agent is stopped, null for never; absent where the
  // backend stops none.
  hibernation?: {
    readonly minutes: number | null
    readonly onChange: (minutes: number | null) => void
  }
  // Whether agents get git worktrees, an Experimental feature the backend keeps; absent
  // where the backend has none.
  worktrees?: {
    readonly enabled: boolean
    readonly onChange: (enabled: boolean) => void
  }
  // The forges whose pull requests the Worktrees panel shows, an Experimental feature the backend keeps;
  // absent where the backend has none.
  forges?: {
    readonly list: readonly ForgeSwitch[]
    readonly onChange: (forge: ForgeName, enabled: boolean) => void
    // Runs the installer of a forge's tool that isn't here; absent where none can run.
    readonly onInstall?: ((forge: ForgeName, command: string) => void) | undefined
    // The forges whose installer runs now.
    readonly installing?: ReadonlySet<ForgeName> | undefined
    // Runs a signed-out host's sign-in command in a terminal.
    readonly onSignIn?: ((forge: ForgeName, host: string, command: string) => void) | undefined
    // The hosts whose sign-in runs now, as `${forge}/${host}`.
    readonly signingIn?: ReadonlySet<string> | undefined
  }
  // Whether the page can show desktop notifications, as the desktop app can.
  notices?: boolean
  // Whether the system's notifications play the sound themselves, at the system's alert
  // volume, as on macOS.
  systemSounds?: boolean
  // Plays the notice sound at a volume, for the person to hear what they set.
  hearSound?: (volume: number, sound?: NoticeSound) => void
  // Whether the backend reads agents' conversations, which the chat view shows.
  chat?: boolean
  // Agents whose sessions resume once connected; absent where the backend has none.
  agents?: {
    readonly list: readonly AgentSwitch[]
    readonly onChange: (agent: AgentSwitch["agent"], connected: boolean) => void
    // Runs the installer of an agent that isn't here; absent where none can run.
    readonly onInstall?: ((agent: AgentSwitch["agent"], command: string) => void) | undefined
    // The agents whose installer runs now.
    readonly installing?: ReadonlySet<AgentSwitch["agent"]> | undefined
  }
  // Voice input, as the backend has it; absent where it has none.
  voice?: VoiceAddon
  // Murmur, as the backend has it; absent where it has none.
  murmur?: MurmurAddonValue
  // Whether the desktop app follows experimental builds, which also shows the Experimental tab;
  // absent where it doesn't offer the choice. `on` is undefined until the app has said.
  experimental?: {
    readonly on: boolean | undefined
    readonly onChange: (on: boolean) => void
  }
  // The desktop app's version; absent where the backend has none to give.
  version?: string
  // Opens the desktop app's logs folder; absent where the backend keeps no logs.
  logs?: () => void
  // Removing the desktop app; absent where the backend offers none, as for a portable copy.
  uninstall?: UninstallValue
  // This personal build's own settings; absent where the backend has none.
  personal?: PersonalSettingsValue
  // This personal build's AI profiles; absent where the backend has none.
  aiProfiles?: AiProfilesValue
  automaticExchangeRate?: ExchangeRate | undefined
  // Bureau pixel art preferences.
  bureau?: BureauPreferenceValue
}): React.JSX.Element => {
  const dialog = useRef<HTMLDivElement>(null)
  const hasAgents = agents !== undefined
  const focused = useRef(onFocusedAgent)
  useEffect(() => {
    focused.current = onFocusedAgent
  }, [onFocusedAgent])
  useEffect(() => {
    if (!open || !focusAgent) return undefined
    if (!hasAgents) {
      focused.current?.()
      return undefined
    }
    // The dialog's content mounts, and the dialog takes focus for itself, a moment after it
    // opens: take it from there once the switch is on the page, and again while it settles.
    let frame = 0
    let tries = 0
    let held = 0
    const focusSwitch = (): void => {
      const found = agentSwitch(focusAgent)
      if (!found) {
        if (++tries < 30) frame = requestAnimationFrame(focusSwitch)
        else focused.current?.()
        return
      }
      if (document.activeElement !== found) {
        found.scrollIntoView?.({ block: "center" })
        found.focus()
        held = 0
      } else held += 1
      if (held < 3) frame = requestAnimationFrame(focusSwitch)
      else focused.current?.()
    }
    frame = requestAnimationFrame(focusSwitch)
    return () => cancelAnimationFrame(frame)
  }, [open, focusAgent, hasAgents])
  const panels = useRef<HTMLDivElement>(null)
  const [openSelect, setOpenSelect] = useState<string | null>(null)
  const changeTab = (next: string): void => {
    const chosen = preferencesTabs.find(({ id }) => id === next)
    if (!chosen) return
    onTabChange(chosen.id)
    setOpenSelect(null)
    if (panels.current) panels.current.scrollTop = 0
  }
  const hasVoice = voice?.state.available === true
  const hasMurmur = murmur?.state.available === true
  const hasAddons = hasVoice || hasMurmur
  // About is the app itself: its version, updates, logs and removal; a backend with none of
  // them has no tab for it.
  const hasAbout = version !== undefined || experimental !== undefined || !!logs || !!uninstall
  // The Experimental tab is there only while its switch is on.
  const hasExperimental = experimental?.on === true
  // Agents holds the agents and when to stop the idle ones; a backend with neither, as the
  // website's demo, has no tab for them.
  const hasAgentsTab = hasAgents || hibernation !== undefined
  const hidden = (id: PreferencesTab): boolean =>
    (id === "agents" && !hasAgentsTab) ||
    (id === "addons" && !hasAddons) ||
    (id === "personal" && !personal && !aiProfiles && !bureau) ||
    (id === "about" && !hasAbout) ||
    (id === "experimental" && !hasExperimental)
  // Where no tab is named, Agents opens where there is one, else General.
  const firstTab = hasAgentsTab ? "agents" : "appearance"
  const fallback = tab === "addons" ? firstTab : "general"
  const shown = tab === null ? (hasAgentsTab ? "agents" : "general") : hidden(tab) ? fallback : tab
  // The Experimental tab's switches, one row each.
  const experimentalToggles = [
    {
      id: "agent-avatars",
      label: "Avatars des agents",
      description:
        "Affiche la créature de chaque terminal dans son onglet et son en-tête. En Canvas dézoomé, elle grandit pour rester lisible.",
      checked: value.agentAvatars,
      onToggle: (agentAvatars: boolean) => onChange({ ...value, agentAvatars }),
      disabled: false,
    },
    {
      id: "agent-worktrees",
      label: "Worktrees des agents",
      description: worktrees
        ? "Les agents travaillent dans leurs propres worktrees git, et le panneau Worktrees liste ce que chacun a changé depuis main. Un worktree fusionné est supprimé dès que son terminal est fermé ; s'il contient du travail hors de main, il reste jusqu'à ce que son terminal quitte l'historique, puis est supprimé en conservant ses refs."
        : "Indisponible ici.",
      checked: worktrees?.enabled ?? false,
      onToggle: (enabled: boolean) => worktrees?.onChange(enabled),
      disabled: !worktrees,
    },
  ]
  const lastView = value.enabledViews.length === 1
  const { appearance } = value
  const theme: ThemeEntry<ThemeId> =
    themes.find((entry) => entry.id === appearance.theme) ?? themes[0]
  // A theme drawn in one scheme leaves nothing to choose.
  const onlyScheme = theme.schemes.length === 1 ? theme.schemes[0] : undefined
  // The first sound is the theme's own, which the choice follows; the rest override it.
  const soundItems = [
    { label: `Sonnerie du thème (${soundName(theme.sound)})`, value: "theme" },
    ...sounds.map(({ id, name }) => ({ label: name, value: id })),
  ]
  const { soundChoice } = value
  return (
    <Dialog
      open={open}
      onOpenChange={(expanded) => {
        if (!expanded) {
          setOpenSelect(null)
          onClose()
        }
      }}
      onExitComplete={() => {
        setOpenSelect(null)
        onExitComplete?.()
      }}
      contentRef={dialog}
      label="Préférences"
      backdropClassName="overlay fixed inset-0 z-50"
      positionerClassName="fixed inset-0 z-50 flex items-center justify-center"
      className="modal flex h-[min(640px,calc(100dvh-48px))] w-[min(540px,calc(100vw-32px))] flex-col overflow-hidden max-[480px]:w-[calc(100vw-24px)]"
    >
      <Tabs value={shown} onValueChange={changeTab} className="flex min-h-0 flex-1 flex-col">
        <TabInView tab={shown} within={dialog} />
        <div className="modal-header preferences-heading shrink-0 px-6 pt-5 max-[480px]:px-4">
          <div className="flex items-center justify-between gap-4">
            <h2 id="preferences-title" className="modal-title m-0 text-title font-medium">
              Préférences
            </h2>
            <button
              className="icon-button -mr-2 size-8"
              aria-label="Fermer les préférences"
              onClick={onClose}
            >
              <X size={16} />
            </button>
          </div>
          <TabList
            // On a phone the tabs are wider than the dialog: the list scrolls. Scrolling clips
            // what the indicator's glow draws outside the list, so the list pads out by the glow
            // and takes the padding back in its margin, and the indicator keeps its place.
            className="preferences-tabs mt-3 flex gap-2 max-[600px]:-mx-2 max-[600px]:-mb-2 max-[600px]:overflow-x-auto max-[600px]:px-2 max-[600px]:pb-2 max-[600px]:[scrollbar-width:none]"
            label="Sections des préférences"
            indicatorClassName="bottom-[-1px] h-0.5 max-[600px]:bottom-[calc(0.5rem-1px)]"
          >
            {preferencesTabs
              .filter(({ id }) => !hidden(id))
              .map(({ id, label }) => (
                <Tab
                  key={id}
                  value={id}
                  className="relative min-h-9 px-0 text-left text-body whitespace-nowrap"
                >
                  {label}
                </Tab>
              ))}
          </TabList>
        </div>
        <div ref={panels} className="preferences-panels grid min-h-0 flex-1 overflow-y-auto">
          <TabPanel value="agents" className={panelClasses}>
            {(agents || hibernation) && (
              <Section title="Agents" {...(agents ? { description: agentsExplanation } : {})}>
                {agents && (
                  <AgentSwitches
                    agents={agents.list}
                    onChange={agents.onChange}
                    onInstall={agents.onInstall}
                    installing={agents.installing}
                  />
                )}
                {hibernation && (
                  <div className={settingsCardClasses}>
                    <Select
                      className={`preference-row ${settingRowClasses} [&_[data-part=trigger]]:w-36`}
                      label="Arrêter les agents inactifs après"
                      items={idleChoices}
                      // A saved wait the list doesn't have shows as it is, without being chosen.
                      value={idleChoice(hibernation.minutes)}
                      placeholder={`${hibernation.minutes} minutes`}
                      onValueChange={(choice) =>
                        hibernation.onChange(choice === "off" ? null : Number(choice))
                      }
                      open={open && shown === "agents" && openSelect === "idle-agents"}
                      onOpenChange={(expanded) => setOpenSelect(expanded ? "idle-agents" : null)}
                      portalContainer={dialog}
                    />
                  </div>
                )}
              </Section>
            )}
            <Section
              title="Réponse auto"
              description="Préfixes de commandes autorisés sans confirmation en mode Réponse auto (un par ligne). Push, suppression et réseau restent toujours bloqués."
            >
              <div className={settingsCardClasses}>
                <div className="settings-row flex flex-col gap-2 px-4 py-3 text-body">
                  <div className="flex items-center justify-between gap-4">
                    <label htmlFor="auto-reply-commands-input" className="font-medium">
                      Commandes autorisées
                    </label>
                    <button
                      type="button"
                      className="button min-h-7 shrink-0 px-2.5 text-control"
                      onClick={() => {
                        const { autoReplyCommands: _previous, ...rest } = value
                        onChange(rest)
                      }}
                    >
                      Réinitialiser
                    </button>
                  </div>
                  <textarea
                    id="auto-reply-commands-input"
                    rows={4}
                    className="field field-input min-h-20 w-full resize-y px-2.5 py-2 font-mono text-control leading-5"
                    key={(value.autoReplyCommands ?? defaultAutoReplyCommands).join("\n")}
                    defaultValue={(value.autoReplyCommands ?? defaultAutoReplyCommands).join("\n")}
                    onBlur={(event) => {
                      const commands = parseAutoReplyCommands(event.target.value)
                      const { autoReplyCommands: _previous, ...rest } = value
                      onChange(
                        commands.length > 0 ? { ...rest, autoReplyCommands: commands } : rest,
                      )
                    }}
                  />
                </div>
              </div>
            </Section>
          </TabPanel>
          <TabPanel value="appearance" className={panelClasses}>
            <Section title="Thème">
              <div className={settingsCardClasses}>
                <Select
                  className={`preference-row ${settingRowClasses} [&_[data-part=trigger]]:w-52`}
                  label="Thème"
                  items={themeItems}
                  // A saved theme the app doesn't have shows as the one drawn, Coolant,
                  // without being chosen, so picking Coolant saves it.
                  value={theme.id === appearance.theme ? theme.id : ""}
                  placeholder={theme.name}
                  onValueChange={(id) => {
                    const chosen = themes.find((entry) => entry.id === id)
                    if (chosen)
                      onChange({
                        ...value,
                        appearance: { ...appearance, theme: chosen.id, followView: false },
                      })
                  }}
                  open={open && shown === "appearance" && openSelect === "theme"}
                  onOpenChange={(expanded) => setOpenSelect(expanded ? "theme" : null)}
                  portalContainer={dialog}
                />
                {/* A disabled fieldset disables the segment group inside it. */}
                <fieldset
                  className={`preference-row ${settingRowClasses} m-0 min-w-0`}
                  aria-labelledby="theme-scheme-label"
                  aria-describedby="theme-scheme-description"
                  disabled={onlyScheme !== undefined}
                >
                  <SettingText
                    id="theme-scheme-label"
                    label="Mode"
                    description={
                      onlyScheme
                        ? `${theme.name} n'existe qu'en mode ${schemeNames[onlyScheme]}.`
                        : "Suit le système, ou reste en clair ou en sombre."
                    }
                    descriptionId="theme-scheme-description"
                  />
                  {/* Remounted when the theme's schemes change, so it shows the forced mode,
                      and the saved one again, as its checked inputs would not follow. */}
                  <SegmentGroup
                    key={onlyScheme ?? "free"}
                    label="Mode"
                    items={[...schemeItems]}
                    value={onlyScheme ?? appearance.scheme}
                    onValueChange={(next) => {
                      const scheme = schemeItems.find((item) => item.value === next)?.value
                      if (scheme)
                        onChange({
                          ...value,
                          appearance: { ...appearance, scheme, followView: false },
                        })
                    }}
                    className="flex shrink-0 gap-1"
                    itemClassName="flex h-7 min-w-14 items-center justify-center px-2.5 text-control data-disabled:cursor-not-allowed"
                    indicatorClassName="absolute"
                  />
                </fieldset>
              </div>
            </Section>
            <Section title="Disposition">
              <fieldset
                className="view-preferences settings-fieldset m-0 min-w-0 p-0"
                aria-describedby="view-modes-description"
              >
                <legend className="float-left mb-1.5 w-full p-0 px-0.5">
                  <span className={`block ${groupTitleClasses}`}>Vues affichées</span>
                </legend>
                <p
                  id="view-modes-description"
                  className={`clear-both px-0.5 ${sectionDescriptionClasses}`}
                >
                  Vues affichées dans l&apos;en-tête. Au moins une reste active ; avec une seule, le
                  sélecteur garde Accueil, la vue restante et Quotas.
                </p>
                <div className="view-preference-options mt-2.5 grid grid-cols-3 gap-2 max-[360px]:gap-1.5">
                  {viewModes.map((mode) => {
                    const { icon: Icon } = views[mode]
                    const label = viewLabels[mode]
                    const checked = value.enabledViews.includes(mode)
                    const locked = checked && lastView
                    return (
                      <label
                        key={mode}
                        className={`choice-card relative flex min-h-[76px] min-w-0 flex-col justify-between gap-3 p-3 text-body ${locked ? "cursor-not-allowed" : "cursor-pointer"}`}
                        data-state={checked ? "checked" : "unchecked"}
                        data-disabled={locked || undefined}
                      >
                        <Icon aria-hidden="true" className="shrink-0" size={16} strokeWidth={1.5} />
                        <span>{label}</span>
                        <Checkbox
                          className="absolute top-2.5 right-2.5"
                          checked={checked}
                          disabled={locked}
                          onChange={() =>
                            onChange({
                              ...value,
                              enabledViews: viewModes.filter((item) =>
                                item === mode ? !checked : value.enabledViews.includes(item),
                              ),
                            })
                          }
                        />
                      </label>
                    )
                  })}
                </div>
              </fieldset>
              {/* Only where the backend reads agents' conversations. */}
              {chat && (
                <fieldset
                  className="agent-chat-preferences settings-fieldset m-0 mt-2.5 min-w-0 p-0"
                  aria-describedby="agent-chat-description"
                >
                  <legend className="float-left mb-1.5 w-full p-0 px-0.5">
                    <span className={`block ${groupTitleClasses}`}>Afficher les agents en</span>
                  </legend>
                  <p
                    id="agent-chat-description"
                    className={`clear-both px-0.5 ${sectionDescriptionClasses}`}
                  >
                    Agent Chat : lis et réponds aux agents dans un chat plutôt que dans leur
                    terminal. Si le chat ne gère pas une action, réponds dans le terminal.
                  </p>
                  <div className="mt-2.5 grid grid-cols-3 gap-2 max-[360px]:gap-1.5">
                    {agentPresentations.map(({ chatView, label, icon: Icon }) => {
                      const checked = value.chatView === chatView
                      return (
                        <label
                          key={label}
                          className="choice-card solid relative flex min-h-[76px] min-w-0 cursor-pointer flex-col justify-between gap-3 p-3 text-body"
                          data-state={checked ? "checked" : "unchecked"}
                        >
                          <Icon
                            aria-hidden="true"
                            className="shrink-0"
                            size={16}
                            strokeWidth={1.5}
                          />
                          <span>{label}</span>
                          {/* The checkbox's box, round (the toggle recipe), with a dot in place of its check. */}
                          <span className="checkbox absolute top-2.5 right-2.5 flex size-4 shrink-0 items-center justify-center">
                            <input
                              type="radio"
                              name="agent-presentation"
                              className="checkbox-input absolute inset-0 m-0 size-full cursor-pointer"
                              checked={checked}
                              onChange={() => onChange({ ...value, chatView })}
                            />
                            <span
                              aria-hidden="true"
                              className="checkbox-dot pointer-events-none relative"
                            />
                          </span>
                        </label>
                      )
                    })}
                  </div>
                </fieldset>
              )}
            </Section>
            <Section title="Texte">
              <div className={settingsCardClasses}>
                <Select
                  className={`preference-row ${settingRowClasses} [&_[data-part=trigger]]:w-36`}
                  label="Taille du texte des terminaux"
                  items={fontSizes}
                  value={String(value.fontSize)}
                  onValueChange={(size) => onChange({ ...value, fontSize: Number(size) })}
                  open={open && shown === "appearance" && openSelect === "font-size"}
                  onOpenChange={(expanded) => setOpenSelect(expanded ? "font-size" : null)}
                  portalContainer={dialog}
                />
                <div className={`preference-row ${settingRowClasses}`}>
                  <SettingText
                    id="ligatures-label"
                    label="Ligatures"
                    description="Relie les paires comme => et != en un seul symbole dans les terminaux et le code."
                    descriptionId="ligatures-description"
                  />
                  <Switch
                    checked={value.ligatures}
                    onChange={(ligatures) => onChange({ ...value, ligatures })}
                    labelledBy="ligatures-label"
                    describedBy="ligatures-description"
                  />
                </div>
              </div>
            </Section>
          </TabPanel>
          <TabPanel value="general" className={panelClasses}>
            <Section title="Accueil">
              <div className={settingsCardClasses}>
                <div className={`preference-row ${settingRowClasses}`}>
                  <SettingText
                    id="greeting-name-label"
                    label="Prénom"
                    description="Affiché dans le « Bonjour » de l'écran d'accueil. Vide par défaut."
                    descriptionId="greeting-name-description"
                  />
                  <span className="field flex h-9 w-44 shrink-0 items-center px-2">
                    <input
                      type="text"
                      className="field-input min-w-0 flex-1 text-control"
                      maxLength={40}
                      placeholder="Aucun"
                      value={value.greetingName ?? ""}
                      aria-labelledby="greeting-name-label"
                      aria-describedby="greeting-name-description"
                      onChange={(event) => {
                        const next = event.target.value.slice(0, 40)
                        const { greetingName: _previous, ...rest } = value
                        onChange(next.length > 0 ? { ...rest, greetingName: next } : rest)
                      }}
                      onBlur={(event) => {
                        const trimmed = event.target.value.trim().slice(0, 40)
                        const { greetingName: _previous, ...rest } = value
                        onChange(trimmed.length > 0 ? { ...rest, greetingName: trimmed } : rest)
                      }}
                    />
                  </span>
                </div>
              </div>
            </Section>
            <Section title="Panneau et barre latérale">
              <div className={settingsCardClasses}>
                <div className={`preference-row ${settingRowClasses}`}>
                  <SettingText
                    id="daily-token-budget-label"
                    label="Budget quotidien de jetons"
                    description="Affiché dans Jetons du jour si renseigné. Vide par défaut."
                    descriptionId="daily-token-budget-description"
                  />
                  <span className="field flex h-9 w-44 shrink-0 items-center px-2">
                    <input
                      type="number"
                      min={1}
                      step={1000}
                      className="field-input min-w-0 flex-1 text-control"
                      placeholder="Aucun"
                      value={value.dailyTokenBudget ?? ""}
                      aria-labelledby="daily-token-budget-label"
                      aria-describedby="daily-token-budget-description"
                      onChange={(event) => {
                        const raw = event.target.value.trim()
                        const parsed = Number(raw)
                        const { dailyTokenBudget: _previous, ...rest } = value
                        onChange(
                          raw.length > 0 && Number.isFinite(parsed) && parsed > 0
                            ? { ...rest, dailyTokenBudget: Math.round(parsed) }
                            : rest,
                        )
                      }}
                    />
                  </span>
                </div>
                <div className={`preference-row ${settingRowClasses}`}>
                  <SettingText
                    id="pinned-skills-label"
                    label="Skills épinglés"
                    description="Liste séparée par des virgules. Vide par défaut."
                    descriptionId="pinned-skills-description"
                  />
                  <span className="field flex h-9 w-44 shrink-0 items-center px-2">
                    <input
                      type="text"
                      className="field-input min-w-0 flex-1 text-control"
                      placeholder="Aucun"
                      defaultValue={(value.pinnedSkills ?? []).join(", ")}
                      key={(value.pinnedSkills ?? []).join(",")}
                      aria-labelledby="pinned-skills-label"
                      aria-describedby="pinned-skills-description"
                      onBlur={(event) => {
                        const skills = event.target.value
                          .split(",")
                          .map((item) => item.trim())
                          .filter((item) => item.length > 0)
                        const { pinnedSkills: _previous, ...rest } = value
                        onChange(skills.length > 0 ? { ...rest, pinnedSkills: skills } : rest)
                      }}
                    />
                  </span>
                </div>
              </div>
            </Section>
            <Section title="Tarifs des jetons">
              <div className={settingsCardClasses}>
                <TokenPrices
                  prices={value.tokenPrices ?? []}
                  automaticRate={automaticExchangeRate}
                  manualRate={value.manualExchangeRate}
                  onRateChange={(manualExchangeRate) => {
                    const { manualExchangeRate: _previous, ...rest } = value
                    onChange(manualExchangeRate ? { ...rest, manualExchangeRate } : rest)
                  }}
                  onChange={(tokenPrices) => {
                    const { tokenPrices: _previous, ...rest } = value
                    onChange(tokenPrices.length > 0 ? { ...rest, tokenPrices } : rest)
                  }}
                />
              </div>
            </Section>
            <Section title="Notifications">
              <div className={settingsCardClasses}>
                <div className={`preference-row ${settingRowClasses}`}>
                  <SettingText
                    id="notify-needs-label"
                    label="Prévenir quand un agent a besoin de toi"
                    description={
                      notices
                        ? "Une bulle en coin dans TDeck, ou une notification bureau en arrière-plan, pour une question, une validation ou un blocage. Cliquer ouvre la boîte de réception."
                        : "Une bulle en coin pour une question, une validation ou un blocage. Cliquer ouvre la boîte de réception."
                    }
                    descriptionId="notify-needs-description"
                  />
                  <Switch
                    checked={value.notifyNeeds}
                    onChange={(notifyNeeds) => onChange({ ...value, notifyNeeds })}
                    labelledBy="notify-needs-label"
                    describedBy="notify-needs-description"
                  />
                </div>
                <div className={`preference-row ${settingRowClasses}`}>
                  <SettingText
                    id="notify-finished-label"
                    label="Prévenir quand un agent a fini"
                    description={
                      notices
                        ? "Une notification bureau quand un agent termine sa tâche ou qu'un tour échoue, pendant que TDeck est en arrière-plan."
                        : "Uniquement dans l'application bureau."
                    }
                    descriptionId="notify-finished-description"
                  />
                  <Switch
                    checked={value.notifyFinished}
                    onChange={(notifyFinished) => onChange({ ...value, notifyFinished })}
                    labelledBy="notify-finished-label"
                    describedBy="notify-finished-description"
                    disabled={!notices}
                  />
                </div>
              </div>
            </Section>
            {/* Only where Novadeck rings through desktop notifications. */}
            {notices && (
              <Section title="Sonnerie">
                <div className={settingsCardClasses}>
                  <div className={`preference-row ${settingRowClasses}`}>
                    <SettingText
                      id="sound-label"
                      label="Jouer la sonnerie"
                      description="TDeck sonne quand un agent a besoin de toi ou a fini. Se tait en mode Ne pas déranger si le système l'indique."
                      descriptionId="sound-description"
                    />
                    <Switch
                      checked={value.sound}
                      onChange={(sound) => onChange({ ...value, sound })}
                      labelledBy="sound-label"
                      describedBy="sound-description"
                    />
                  </div>
                  {/* What it rings with and how loud matter only while it rings. */}
                  {value.sound && (
                    <>
                      <Select
                        className={`preference-row ${settingRowClasses} [&_[data-part=trigger]]:w-52`}
                        label="Son"
                        items={soundItems}
                        value={soundChoice}
                        onValueChange={(next) => {
                          const chosen = { ...value, soundChoice: soundChoiceOf(next) }
                          onChange(chosen)
                          // Picking a sound plays it, as the system's own sound settings do.
                          hearSound?.(value.soundVolume, soundInEffect(chosen))
                        }}
                        open={open && shown === "general" && openSelect === "sound"}
                        onOpenChange={(expanded) => setOpenSelect(expanded ? "sound" : null)}
                        portalContainer={dialog}
                      />
                      <div className={`preference-row ${settingRowClasses}`}>
                        {systemSounds ? (
                          <SettingText
                            id="sound-volume-label"
                            label="Volume"
                            description="Pour la sonnerie dans TDeck. Les notifications bureau utilisent le volume système."
                            descriptionId="sound-volume-description"
                          />
                        ) : (
                          <span id="sound-volume-label">Volume</span>
                        )}
                        <span className="flex shrink-0 items-center gap-3">
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={value.soundVolume}
                            onChange={(event) =>
                              onChange({ ...value, soundVolume: Number(event.target.value) })
                            }
                            aria-labelledby="sound-volume-label"
                            aria-valuetext={`${Math.round(value.soundVolume * 100)}%`}
                            {...(systemSounds
                              ? { "aria-describedby": "sound-volume-description" }
                              : {})}
                            className="settings-range w-32 cursor-pointer"
                          />
                          <button
                            type="button"
                            className="button min-h-8 shrink-0 px-3 text-control"
                            onClick={() => hearSound?.(value.soundVolume)}
                          >
                            Écouter
                          </button>
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </Section>
            )}
            {transcripts && (
              <Section title="Stockage">
                <div className={settingsCardClasses}>
                  <div className={`preference-row ${settingRowClasses}`}>
                    <SettingText
                      id="transcripts-label"
                      label="Transcriptions"
                      description={
                        transcripts.available
                          ? "Réaffiche les sorties récentes après un redémarrage. Enregistrées chiffrées sur cet ordinateur."
                          : "Indisponible sur cet ordinateur : les sorties récentes ne sont enregistrées que chiffrées, et TDeck ne peut pas y protéger la clé."
                      }
                      descriptionId="transcripts-description"
                    />
                    <Switch
                      checked={transcripts.available && transcripts.enabled}
                      onChange={transcripts.onChange}
                      labelledBy="transcripts-label"
                      describedBy="transcripts-description"
                      disabled={!transcripts.available}
                    />
                  </div>
                </div>
              </Section>
            )}
          </TabPanel>
          {hasAddons && (
            <TabPanel value="addons" className={panelClasses}>
              {hasVoice && (
                <Section
                  title="Dictée vocale"
                  description="Dicte tes consignes dans les terminaux. La parole est transcrite sur cet ordinateur et n'en sort jamais."
                >
                  <VoiceInput
                    voice={voice}
                    open={open && shown === "addons"}
                    portalContainer={dialog}
                  />
                </Section>
              )}
              {hasMurmur && (
                <Section title={MURMUR_NAME} description={murmurDescription}>
                  <MurmurAddon murmur={murmur} />
                </Section>
              )}
            </TabPanel>
          )}
          {(personal || aiProfiles || bureau) && (
            <TabPanel value="personal" className={panelClasses}>
              <PersonalSettingsPanel
                {...(personal ? { personal } : {})}
                {...(aiProfiles ? { aiProfiles } : {})}
                {...(bureau ? { bureau } : {})}
                open={open && shown === "personal"}
                portalContainer={dialog}
              />
            </TabPanel>
          )}
          <TabPanel value="shortcuts" className={panelClasses}>
            {shortcutGroups(currentPlatform(), hasVoice).map(({ title, description, items }) => (
              <Section
                key={title}
                title={title}
                description={description}
                label={`Raccourcis : ${title}`}
              >
                <dl className={`shortcut-list m-0 ${settingsCardClasses}`}>
                  {items.map(({ label, display }) => (
                    <div
                      key={label}
                      className="settings-row flex min-h-10.5 items-center justify-between gap-4 px-4 py-2 text-body"
                    >
                      <dt className="m-0 min-w-0">{label}</dt>
                      <dd className="m-0 flex shrink-0 gap-1">
                        {display.map((key) => (
                          <kbd
                            key={key}
                            className="h-5.5 min-w-5.5 pt-0.5 text-caption leading-none"
                          >
                            {key}
                          </kbd>
                        ))}
                      </dd>
                    </div>
                  ))}
                </dl>
              </Section>
            ))}
          </TabPanel>
          {hasAbout && (
            <TabPanel value="about" className={panelClasses}>
              <h3 className="m-0 text-lead font-semibold">{brandName}</h3>
              {version && (
                <dl className={`${settingsCardClasses} m-0`}>
                  <div className={`preference-row ${settingRowClasses}`}>
                    <dt className="m-0">Version</dt>
                    <dd className="m-0 select-text">{versionText(version)}</dd>
                  </div>
                </dl>
              )}
              {experimental && (
                <Section title="Mises à jour">
                  <div className={settingsCardClasses}>
                    <div className={`preference-row ${settingRowClasses}`}>
                      <SettingText
                        id="experimental-label"
                        label="Expérimental"
                        description={
                          version && personalBuild(version)
                            ? "Essaie les fonctionnalités en cours de développement dans l’onglet Expérimental. Les mises à jour automatiques sont désactivées dans cette version personnelle."
                            : "Reçois les nouvelles versions dès leur sortie, avant le canal stable, et essaie les fonctions en cours de développement dans l'onglet Expérimental. Désactiver ne revient pas à une version précédente."
                        }
                        descriptionId="experimental-description"
                      />
                      <Switch
                        checked={experimental.on === true}
                        onChange={experimental.onChange}
                        labelledBy="experimental-label"
                        describedBy="experimental-description"
                        disabled={experimental.on === undefined}
                      />
                    </div>
                  </div>
                </Section>
              )}
              {(logs || uninstall) && (
                <div className="flex flex-col gap-2.5">
                  {logs && (
                    <div className={settingsCardClasses}>
                      <AddonRow
                        scope="about"
                        id="logs"
                        label="Journaux"
                        description="Ce que TDeck a enregistré de ses derniers lancements, sans le contenu des terminaux en mode normal. À joindre à un signalement."
                      >
                        <button
                          type="button"
                          className="button min-h-8 shrink-0 px-3 text-control"
                          aria-describedby="about-logs-description"
                          onClick={logs}
                        >
                          Ouvrir le dossier des journaux
                        </button>
                      </AddonRow>
                    </div>
                  )}
                  {uninstall && <UninstallApp uninstall={uninstall} />}
                </div>
              )}
            </TabPanel>
          )}
          {hasExperimental && (
            <TabPanel value="experimental" className={panelClasses}>
              <div className={settingsCardClasses}>
                {experimentalToggles.map(
                  ({ id, label, description, checked, onToggle, disabled }) => (
                    <div key={id} className={`preference-row ${settingRowClasses}`}>
                      <SettingText
                        id={`${id}-label`}
                        label={label}
                        description={description}
                        descriptionId={`${id}-description`}
                      />
                      <Switch
                        checked={checked}
                        onChange={onToggle}
                        labelledBy={`${id}-label`}
                        describedBy={`${id}-description`}
                        disabled={disabled}
                      />
                    </div>
                  ),
                )}
              </div>
              {forges && (
                <Section title="Intégrations de forges" description={forgesExplanation}>
                  <ForgeSwitches
                    forges={forges.list}
                    onChange={forges.onChange}
                    onInstall={forges.onInstall}
                    installing={forges.installing}
                    onSignIn={forges.onSignIn}
                    signingIn={forges.signingIn}
                  />
                </Section>
              )}
            </TabPanel>
          )}
        </div>
      </Tabs>
    </Dialog>
  )
}
