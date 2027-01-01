import { installContextMenu, type MenuApi } from "./contextMenu";
import { setLanguage } from "./language";

export interface SetupOptions {
  /** Langue de l'interface au moment de l'appel : `() => i18n.language`, ou `() => "fr"` pour une app en français seulement. */
  language: () => string;
  /** `{ Menu, PredefinedMenuItem }` de `@tauri-apps/api/menu` : le clic droit n'affiche plus que Couper, Copier, Coller, Tout sélectionner. */
  menu: MenuApi;
}

/** Une fois par fenêtre, dans `main.tsx`, avant le premier rendu. */
export function setupUi({ language, menu }: SetupOptions) {
  setLanguage(language);
  installContextMenu(menu);
}
