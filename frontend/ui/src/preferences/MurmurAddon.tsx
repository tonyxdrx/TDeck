import type { Refusal } from "@novadeck/core/addons/addon"
import { formatSize, stepLabel } from "@novadeck/core/addons/format"
import {
  MURMUR_NAME,
  murmurChecking,
  unchecked,
  type Murmur,
  type MurmurState,
} from "@novadeck/core/addons/murmur"
import { ConfirmDialog } from "@novadeck/toolkit/ConfirmDialog"
import { SubjectBar, SubjectDetail, SubjectName, SubjectSide } from "@novadeck/toolkit/SubjectBar"
import { Switch } from "@novadeck/toolkit/Switch"
import { Sparkles } from "lucide-react"
import { useState } from "react"

import {
  AddonDetails,
  AddonFailure,
  AddonRow,
  addonNoteClasses,
  addonRowClasses,
  InstallProgress,
  refusalMessage,
} from "./addon-parts"
import {
  deviceText,
  murmurDownloadNote,
  murmurInstallSize,
  murmurUncheckedText,
} from "./murmur-addon"
import { settingsCardClasses } from "./settings"

// What the removal asks about, named as the card names it, and what it frees.
const removalBar = (shown: MurmurState, asking: "uninstall" | "remove"): React.JSX.Element => (
  <SubjectBar>
    <SubjectSide>
      <Sparkles size={14} strokeWidth={1.5} aria-hidden="true" />
      <SubjectName>{MURMUR_NAME}</SubjectName>
    </SubjectSide>
    <SubjectDetail end>
      {formatSize(asking === "uninstall" ? murmurInstallSize(shown) : shown.sizes.model)}
    </SubjectDetail>
  </SubjectBar>
)

export type MurmurAddonValue = {
  readonly state: MurmurState
  readonly actions: Pick<Murmur, "install" | "cancel" | "uninstall" | "set">
}

const Note = ({ children }: { readonly children: string }): React.JSX.Element => (
  <div className={settingsCardClasses}>
    <p className={`${addonRowClasses} m-0 ${addonNoteClasses}`}>{children}</p>
  </div>
)

// Murmur's card in Preferences' Addons tab: install it, turn it on, take it away. There is
// no model or language to choose. `murmur` is absent where the backend has none.
export const MurmurAddon = ({
  murmur,
}: {
  readonly murmur: MurmurAddonValue | undefined
}): React.JSX.Element => {
  const [confirming, setConfirming] = useState(false)
  // What the dialog asks, kept after it closes so its words don't change while it fades: the
  // whole uninstall, or only the model kept beside a verdict.
  const [asking, setAsking] = useState<"uninstall" | "remove">("uninstall")
  // Set once the person confirms an uninstall, holding the failure then showing: the state
  // has no field for a removal under way, so the card waits for the engine to be gone, a
  // new failure to turn up, or the removal to settle (a repeat of the same failure).
  const [removing, setRemoving] = useState<{ readonly refused: Refusal | null } | null>(null)
  // The dialog asks about the card it opened on: a card that became another (an install
  // elsewhere passed, or the model went) closes it, so it never confirms what it no longer is.
  const shape = murmur ? `${murmur.state.installed}/${murmur.state.kept}` : ""
  const [openedOn, setOpenedOn] = useState(shape)
  if (openedOn !== shape) {
    setOpenedOn(shape)
    setConfirming(false)
    setAsking("uninstall")
  }
  if (
    removing &&
    murmur &&
    ((!murmur.state.installed && !murmur.state.kept) || murmur.state.refused !== removing.refused)
  )
    setRemoving(null)
  if (!murmur) return <Note>{`${MURMUR_NAME} n'est pas disponible ici.`}</Note>
  const { state, actions } = murmur
  const { installing, installed, check, unsupported } = state
  // What went wrong: the runner's word, or else the backend's refusal of a call.
  const failure =
    state.failure ?? (state.refused ? refusalMessage(state.refused, MURMUR_NAME) : null)
  const recheck = unsupported?.source === "check"
  const owed = unchecked(state)
  if (!state.available)
    return (
      <Note>{`Cette distribution ne contient aucun moteur ${MURMUR_NAME} pour cette plateforme.`}</Note>
    )
  // An install under way is shown whatever the verdict said: Check again keeps it until the new check ends.
  if (installing)
    return (
      <div className={settingsCardClasses}>
        <InstallProgress
          title={stepLabel(installing.step, murmurChecking)}
          {...(installing.step !== "check" && {
            detail: `${formatSize(installing.received)} sur ${formatSize(installing.total)}`,
          })}
          label={stepLabel(installing.step, murmurChecking)}
          received={installing.step === "check" ? 0 : installing.received}
          total={installing.total}
          indeterminate={installing.step === "check"}
          onCancel={actions.cancel}
        />
      </div>
    )
  // Known not to run here, by the app or by an install: nothing to install, and why behind Details.
  // Files that stay beside the verdict (their removal failed) keep the installed card, with its
  // Uninstall; the app's word also never takes away an install that works.
  const dialog = (
    <ConfirmDialog
      subject={confirming ? state : null}
      bar={(shown) => removalBar(shown, asking)}
      title={() => (asking === "uninstall" ? "Désinstaller cet ajout ?" : "Supprimer le modèle ?")}
      description={(shown) =>
        asking === "uninstall"
          ? `Le moteur et le modèle sont supprimés de cet ordinateur, ce qui libère ${formatSize(murmurInstallSize(shown))}. Tu peux les réinstaller plus tard.`
          : `Le modèle est supprimé de cet ordinateur, ce qui libère ${formatSize(shown.sizes.model)}. Revérifier le télécharge de nouveau.`
      }
      confirmLabel={asking === "uninstall" ? "Désinstaller" : "Supprimer"}
      cancelLabel="Annuler"
      onConfirm={() => {
        setConfirming(false)
        setRemoving({ refused: state.refused })
        void actions.uninstall().finally(() => setRemoving(null))
      }}
      onCancel={() => setConfirming(false)}
      widthClassName="w-[min(380px,calc(100vw-32px))]"
    />
  )
  if (unsupported !== null && !installed)
    return (
      <>
        <div className={settingsCardClasses}>
          <div className={addonRowClasses}>
            <span className={addonNoteClasses}>Indisponible sur cet ordinateur</span>
          </div>
          <AddonDetails
            {...(recheck && {
              action: {
                label: "Revérifier",
                onClick: actions.install,
                disabled: removing !== null,
              },
            })}
          >
            {unsupported.reason}
          </AddonDetails>
          {state.kept && (
            // A model downloaded earlier stays through a verdict, so it can be removed.
            <AddonRow
              scope="murmur"
              id="remove-model"
              label="Modèle"
              description={`Téléchargé précédemment, ${formatSize(state.sizes.model)}.`}
            >
              <button
                type="button"
                className="button min-h-8 shrink-0 px-3 text-control"
                disabled={removing !== null}
                onClick={() => {
                  setAsking("remove")
                  setConfirming(true)
                }}
              >
                {removing !== null ? "Suppression…" : "Supprimer"}
              </button>
            </AddonRow>
          )}
        </div>
        {dialog}
      </>
    )
  if (!installed)
    return (
      <div className={settingsCardClasses}>
        {/* Off until it is on the computer: an install turns it on. */}
        <AddonRow
          scope="murmur"
          id="enabled"
          label="Activé"
          description="S'active après l'installation."
        >
          <Switch
            checked={false}
            onChange={() => {}}
            disabled
            labelledBy="murmur-enabled"
            describedBy="murmur-enabled-description"
          />
        </AddonRow>
        <div className={addonRowClasses}>
          <span className={addonNoteClasses}>{murmurDownloadNote(state)}</span>
          <button
            type="button"
            className="button primary min-h-8 shrink-0 px-3 text-control"
            onClick={actions.install}
          >
            Installer
          </button>
        </div>
        {failure && <AddonFailure>{failure}</AddonFailure>}
      </div>
    )
  const busy = removing !== null
  // Files beside a verdict and no passed check: it can't run, so no switch that looks as if it did.
  const blocked = unsupported !== null && check === null
  // Nothing to retry where the app's word holds, or no check can run beside a verdict.
  const noRetry = unsupported !== null && (check === null || !recheck)
  return (
    <>
      <div className={settingsCardClasses}>
        {blocked ? (
          <>
            <div className={addonRowClasses}>
              <span className={addonNoteClasses}>Indisponible sur cet ordinateur</span>
            </div>
            <AddonDetails
              {...(recheck && {
                action: { label: "Revérifier", onClick: actions.install, disabled: busy },
              })}
            >
              {unsupported?.reason ?? ""}
            </AddonDetails>
          </>
        ) : (
          <AddonRow scope="murmur" id="enabled" label="Activé">
            <Switch
              checked={state.enabled}
              onChange={(enabled) => actions.set({ enabled })}
              disabled={busy}
              labelledBy="murmur-enabled"
            />
          </AddonRow>
        )}
        {check && (
          <div className={addonRowClasses}>
            <span className={addonNoteClasses}>{deviceText(check)}</span>
          </div>
        )}
        <AddonRow
          scope="murmur"
          id="uninstall"
          label="Désinstaller"
          description={`Libère ${formatSize(murmurInstallSize(state))}.`}
        >
          <button
            type="button"
            className="button min-h-8 shrink-0 px-3 text-control"
            disabled={busy}
            onClick={() => {
              setAsking("uninstall")
              setConfirming(true)
            }}
          >
            {busy ? "Suppression…" : "Désinstaller"}
          </button>
        </AddonRow>
        {(failure || (owed && !noRetry)) && (
          // Installed with no check that passed, murmur can't run yet: another install runs
          // the check again, unless the app's word holds, where nothing can run it.
          <div className="flex items-center justify-between gap-6">
            {failure ? (
              <AddonFailure>{failure}</AddonFailure>
            ) : (
              <p className={`${addonNoteClasses} m-0 px-4 py-3`}>{murmurUncheckedText}</p>
            )}
            {!noRetry && (
              <button
                type="button"
                className="button mr-4 min-h-8 shrink-0 px-3 text-control"
                disabled={busy}
                onClick={actions.install}
              >
                Réessayer
              </button>
            )}
          </div>
        )}
      </div>
      {dialog}
    </>
  )
}
