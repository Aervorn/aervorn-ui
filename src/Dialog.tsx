import { useState, type ReactNode } from "react";
import { Backdrop, type DialogKeys, type DialogTop } from "./Backdrop";
import { useDirty, useDraft } from "./drafts";
import { uiLanguage } from "./language";

const TEXTS = {
  fr: { title: "Abandonner la saisie ?", message: "Ce que tu as saisi n'est pas enregistré.", keep: "Continuer la saisie", discard: "Abandonner" },
  en: { title: "Discard your changes?", message: "What you entered hasn't been saved.", keep: "Keep Editing", discard: "Discard" },
};

export interface DialogProps {
  /** Nom de la boîte, lu par VoiceOver : en général le même que son titre. */
  label: string;
  onClose: () => void;
  /** Opération en cours (écriture, suppression…) : ni Échap, ni un clic à côté, ni Entrée n'agissent. Les boutons restent à désactiver. */
  locked?: boolean;
  /** Valeurs des champs (`values={[nom, couleur]}`), déjà remplies à l'ouverture. Dès qu'elles ne sont plus celles de l'ouverture, la
   *  boîte est `dirty`. */
  values?: unknown;
  /** Quelque chose a été saisi, quand `values` ne suffit pas à le savoir : Échap et un clic à côté demandent « Abandonner la saisie ? ». Un bouton « Annuler » de
   *  l'app ferme sans demander. Compte aussi comme une saisie en cours (`hasDraft`). */
  dirty?: boolean;
  /** La boîte est alors un formulaire : appelé avec Entrée ou un bouton `type="submit"`. */
  onSubmit?: () => void;
  /** Distance au haut de la fenêtre, en pixels ou en CSS (`"18vh"`). Sans elle, la boîte est centrée. */
  top?: DialogTop;
  /** Touches propres à la boîte (`{ Enter: finish }`), même si rien n'y a le clavier. Un champ à valider : `onSubmit`. */
  keys?: DialogKeys;
  /** En pixels ; sinon, la largeur de `.dialog` dans l'app. */
  width?: number;
  /** Ajouté à `dialog`. */
  className?: string;
  children: ReactNode;
}

/** Boîte de dialogue : le fond, la fermeture et le clavier viennent de `Backdrop` ; l'aspect de `.dialog` reste celui de l'app. */
export function Dialog({ label, onClose, locked = false, values, dirty: forced = false, onSubmit, top, keys, width, className, children }: DialogProps) {
  const [leaving, setLeaving] = useState(false);
  const changed = useDirty(values);
  const dirty = forced || changed;
  useDraft(dirty);
  const close = () => {
    if (locked) return;
    if (dirty) setLeaving(true);
    else onClose();
  };
  const frame = {
    className: className ? `dialog ${className}` : "dialog",
    style: width === undefined ? undefined : { width },
    role: "dialog",
    "aria-modal": true,
    "aria-label": label,
  };
  const t = TEXTS[uiLanguage()];
  return (
    <>
      {/* Verrouillée, elle garde Échap pour elle : rien ne se ferme derrière */}
      <Backdrop onClose={close} top={top} keys={locked ? undefined : keys}>
        {onSubmit ? (
          <form
            {...frame}
            onSubmit={(e) => {
              e.preventDefault();
              if (!locked) onSubmit();
            }}
          >
            {children}
          </form>
        ) : (
          <div {...frame}>{children}</div>
        )}
      </Backdrop>
      {leaving && (
        <Dialog label={t.title} top={top} onClose={() => setLeaving(false)}>
          <h3>{t.title}</h3>
          <p>{t.message}</p>
          <div className="dialog-actions">
            <button type="button" className="button" autoFocus onClick={() => setLeaving(false)}>
              {t.keep}
            </button>
            <button type="button" className="button danger" onClick={onClose}>
              {t.discard}
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
