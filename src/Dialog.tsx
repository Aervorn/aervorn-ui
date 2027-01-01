import type { ReactNode } from "react";
import { Backdrop } from "./Backdrop";

export interface DialogProps {
  /** Nom de la boîte, lu par VoiceOver : en général le même que son titre. */
  label: string;
  onClose: () => void;
  /** Opération en cours (écriture, suppression…) : ni Échap, ni un clic à côté, ni Entrée n'agissent. Les boutons restent à désactiver. */
  locked?: boolean;
  /** La boîte est alors un formulaire : appelé avec Entrée ou un bouton `type="submit"`. */
  onSubmit?: () => void;
  /** En pixels ; sinon, la largeur de `.dialog` dans l'app. */
  width?: number;
  /** Ajouté à `dialog`. */
  className?: string;
  children: ReactNode;
}

/** Boîte de dialogue : le fond, la fermeture et le clavier viennent de `Backdrop` ; l'aspect de `.dialog` reste celui de l'app. */
export function Dialog({ label, onClose, locked = false, onSubmit, width, className, children }: DialogProps) {
  const frame = {
    className: className ? `dialog ${className}` : "dialog",
    style: width === undefined ? undefined : { width },
    role: "dialog",
    "aria-modal": true,
    "aria-label": label,
  };
  return (
    // Verrouillée, elle garde Échap pour elle : rien ne se ferme derrière
    <Backdrop onClose={() => !locked && onClose()}>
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
