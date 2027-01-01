import { useRef, type ReactNode } from "react";
import { useLayer } from "./escape";

/** Fond d'une boîte de dialogue : un clic à côté la ferme, Échap aussi (seulement celle du dessus). Ce qui est derrière ne répond plus.
 *  Le clic compte à l'appui et sur le fond seulement : avec `onClick`, sélectionner le texte d'un champ et relâcher hors de la boîte la fermerait. */
export function Backdrop({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useLayer(onClose, "dialog", box);
  return (
    <div className="backdrop" ref={box} tabIndex={-1} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      {children}
    </div>
  );
}
