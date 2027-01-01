import { useRef, type ReactNode } from "react";
import { useEscape, useInertBehindProgress } from "./escape";

/** Fond d'une boîte de dialogue : un clic à côté la ferme, Échap aussi (seulement celle du dessus).
 *  Le clic compte à l'appui et sur le fond seulement : avec `onClick`, sélectionner le texte d'un champ et relâcher hors de la boîte la fermerait. */
export function Backdrop({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEscape(onClose);
  useInertBehindProgress(box);
  return (
    <div className="backdrop" ref={box} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      {children}
    </div>
  );
}
