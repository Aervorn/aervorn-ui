import { useEffect, useRef, type ReactNode } from "react";
import { onTop, useLayer } from "./escape";

/** Touches propres à une boîte, par exemple `{ Enter: finish }` ou `{ Space: close }`. */
export type DialogKeys = Partial<Record<"Enter" | "Space", () => void>>;

/** Distance au haut de la fenêtre, en pixels ou en CSS (`"18vh"`). Sans elle, la boîte est centrée. */
export type DialogTop = number | string;

export interface BackdropProps {
  onClose: () => void;
  top?: DialogTop;
  /** Répondent même si rien n'a le clavier dans la boîte ; un bouton ou un champ choisi passe avant. */
  keys?: DialogKeys;
  /** Ajouté à `backdrop`, pour un fond différent (aperçu d'image). */
  className?: string;
  children: ReactNode;
}

/** Ce qui se sert déjà de ↩ ou de l'espace quand il a le clavier. */
const USES_KEYS = "a[href], button, input, textarea, select, summary, audio, video, [contenteditable]";

/** Fond d'une boîte de dialogue : un clic à côté la ferme, Échap aussi (seulement celle du dessus). Ce qui est derrière ne répond plus.
 *  Le clic compte à l'appui et sur le fond seulement : avec `onClick`, sélectionner le texte d'un champ et relâcher hors de la boîte la fermerait. */
export function Backdrop({ onClose, top, keys, className, children }: BackdropProps) {
  const box = useRef<HTMLDivElement>(null);
  useLayer(onClose, "dialog", box);

  const latest = useRef(keys);
  useEffect(() => {
    latest.current = keys;
  });
  const listens = !!keys;
  useEffect(() => {
    if (!listens) return;
    const since = performance.now();
    const onKeyDown = (e: KeyboardEvent) => {
      const action = latest.current?.[e.code === "NumpadEnter" ? "Enter" : (e.code as "Enter" | "Space")];
      // La touche qui vient d'ouvrir la boîte ne la concerne pas
      if (!action || e.timeStamp < since || e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || !onTop(box.current)) return;
      if (e.target instanceof Element && e.target.closest(USES_KEYS)) return;
      // Ni l'app derrière, ni ce qui prend la place de la boîte ne doivent recevoir la même touche
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) action();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [listens]);

  return (
    <div
      className={className ? `backdrop ${className}` : "backdrop"}
      style={top === undefined ? undefined : { alignItems: "start", paddingTop: top }}
      ref={box}
      tabIndex={-1}
      onMouseDown={(e) => {
        if (e.target !== e.currentTarget) return;
        // Sinon le navigateur retire le clavier à la fin de l'appui, même à une boîte ouverte entre-temps
        e.preventDefault();
        onClose();
      }}
    >
      {children}
    </div>
  );
}
