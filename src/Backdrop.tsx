import type { ReactNode } from "react";

/** Fond d'une boîte de dialogue : un clic à côté la ferme.
 *  À l'appui et sur le fond seulement : avec `onClick`, sélectionner le texte d'un champ et relâcher hors de la boîte la fermerait. */
export function Backdrop({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      {children}
    </div>
  );
}
