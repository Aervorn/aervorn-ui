import type { ReactNode } from "react";
import { Backdrop, type DialogKeys, type DialogTop } from "./Backdrop";

export interface DialogProps {
  /** Nom de la boîte, lu par VoiceOver : en général le même que son titre. */
  label: string;
  onClose: () => void;
  /** Opération en cours (écriture, suppression…) : ni Échap, ni un clic à côté, ni Entrée n'agissent. Les boutons restent à désactiver. */
  locked?: boolean;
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
export function Dialog({ label, onClose, locked = false, onSubmit, top, keys, width, className, children }: DialogProps) {
  const frame = {
    className: className ? `dialog ${className}` : "dialog",
    style: width === undefined ? undefined : { width },
    role: "dialog",
    "aria-modal": true,
    "aria-label": label,
  };
  return (
    // Verrouillée, elle garde Échap pour elle : rien ne se ferme derrière
    <Backdrop onClose={() => !locked && onClose()} top={top} keys={locked ? undefined : keys}>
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
  );
}
