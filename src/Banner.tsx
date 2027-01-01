import type { ReactNode } from "react";
import { X } from "lucide-react";

type Closing =
  | {
      /** Le message peut être écarté : ajoute une croix. */
      onClose: () => void;
      /** « Fermer », dans la langue de l'app. */
      closeLabel: string;
    }
  | { onClose?: undefined; closeLabel?: undefined };

export type BannerProps = Closing & {
  /** `error` (rouge, par défaut) : échec, accès refusé. `warning` (orange) : il manque quelque chose, ou c'est à régler. */
  tone?: "error" | "warning";
  /** Un ou deux `.button`, à droite du texte. */
  action?: ReactNode;
  children: ReactNode;
};

/** Message lié à un écran, à placer en haut de celui-ci ; la marge autour est celle de l'écran. Réglages : `error` de `SettingsPage`. */
export function Banner({ tone = "error", action, onClose, closeLabel, children }: BannerProps) {
  return (
    // Une erreur est lue tout de suite par VoiceOver, le reste quand il a fini sa phrase
    <div className={`message-banner ${tone}`} role={tone === "error" ? "alert" : "status"}>
      <div className="message-banner-text">{children}</div>
      {action}
      {onClose && (
        <button type="button" className="message-banner-close" aria-label={closeLabel} title={closeLabel} onClick={onClose}>
          <X size={14} />
        </button>
      )}
    </div>
  );
}
