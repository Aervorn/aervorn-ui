import type { ReactNode } from "react";

/** Cadre affiché pendant que des fichiers sont glissés au-dessus de l'app. Il remplit son conteneur positionné
 *  (`position: relative`), ou toute la fenêtre s'il n'y en a pas. Avec un texte, le fond devient presque opaque. */
export function DropZone({ title, help }: { title?: ReactNode; help?: ReactNode }) {
  const text = title || help;
  return (
    <div className={`drop-zone${text ? " with-text" : ""}`}>
      {title && <p className="drop-zone-title">{title}</p>}
      {help && <p className="drop-zone-help">{help}</p>}
    </div>
  );
}
