import { uiLanguage } from "./language";

type Item = "Cut" | "Copy" | "Paste" | "Separator" | "SelectAll";

/** Ce qu'il faut de `@tauri-apps/api/menu`, fourni par l'app : la bibliothèque ne dépend pas de Tauri. */
export interface MenuApi {
  Menu: { "new"(options: { items: never[] }): Promise<{ popup(): Promise<void> }> };
  PredefinedMenuItem: { "new"(options: { item: Item; text?: string }): Promise<unknown> };
}

const TEXTS = {
  fr: { Cut: "Couper", Copy: "Copier", Paste: "Coller", SelectAll: "Tout sélectionner" },
  en: { Cut: "Cut", Copy: "Copy", Paste: "Paste", SelectAll: "Select All" },
};

const FIELD: Item[] = ["Cut", "Copy", "Paste", "Separator", "SelectAll"];
const READ_ONLY: Item[] = ["Copy", "Separator", "SelectAll"];
/** macOS ne laisse pas copier un mot de passe. */
const PASSWORD: Item[] = ["Paste", "Separator", "SelectAll"];
const TEXT: Item[] = ["Copy"];

/** Champs où l'on tape du texte ; une case, un curseur ou un bouton n'ont pas de menu. */
const TYPED = ["text", "search", "url", "email", "tel", "number", "password"];

/** Le clic est-il sur le texte sélectionné ? */
function onSelection(x: number, y: number): boolean {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return false;
  return Array.from(selection.getRangeAt(0).getClientRects()).some((r) => x >= r.left - 2 && x <= r.right + 2 && y >= r.top - 2 && y <= r.bottom + 2);
}

function itemsFor(e: MouseEvent): Item[] | null {
  const target = e.target instanceof Element ? e.target : null;
  const field = target?.closest("input, textarea");
  if (field instanceof HTMLInputElement && !TYPED.includes(field.type)) return null;
  if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
    if (field.type === "password") return field.readOnly ? null : PASSWORD;
    return field.readOnly ? READ_ONLY : FIELD;
  }
  if (target?.closest("[contenteditable]:not([contenteditable='false'])")) return FIELD;
  return onSelection(e.clientX, e.clientY) ? TEXT : null;
}

let installed = false;

/** Remplace le menu de la page web (Recharger, Inspecter, Services…) par un menu de macOS réduit aux commandes de texte.
 *  Un menu propre à l'app passe avant : il appelle `preventDefault()`. */
export function installContextMenu({ Menu, PredefinedMenuItem }: MenuApi) {
  if (installed) return;
  installed = true;
  // Un menu par forme et par langue, réutilisé
  const menus = new Map<string, Promise<{ popup(): Promise<void> }>>();
  const create = async (items: Item[], lang: "fr" | "en") => {
    const made = await Promise.all(items.map((item) => PredefinedMenuItem.new(item === "Separator" ? { item } : { item, text: TEXTS[lang][item] })));
    return Menu.new({ items: made as never[] });
  };
  // À la remontée : après les menus de l'app
  document.addEventListener("contextmenu", (e) => {
    if (e.defaultPrevented) return;
    e.preventDefault();
    const items = itemsFor(e);
    if (!items) return;
    const lang = uiLanguage();
    const key = `${lang} ${items.join()}`;
    const menu = menus.get(key) ?? create(items, lang);
    menus.set(key, menu);
    // Hors de Tauri (page ouverte dans un navigateur) : pas de menu
    menu.then((m) => m.popup()).catch(() => menus.delete(key));
  });
}
