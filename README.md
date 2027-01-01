# aervorn-ui

Langage visuel commun des apps macOS Aervorn (Navloom, Nuvora, Flux, Glypho, Vestora) : tokens CSS, styles de base, petits composants React, règle stylelint. Lis d'abord [DESIGN.md](DESIGN.md).

## Contenu

| Fichier | Rôle |
| --- | --- |
| `src/tokens.css` | Variables : couleurs `light-dark()`, tailles, rayons, ombres, polices |
| `src/base.css` | Réinitialisation, boutons, sélecteur segmenté (`.segmented`), touches de raccourci, À propos, toast, notes de version, mises à jour, Réglages |
| `src/Keys.tsx` | Raccourci dessiné en touches séparées (`⌘ ,`) |
| `src/settings.tsx` | Réglages : `SettingsPage`, `SettingsList`, `SettingsSection`, `SettingsGroup`, `SettingRow`, `SettingsForm`, `SettingsField`, `Switch`, `Segmented`, `Select`, `NumberField`, `Checklist`, `StatusPill`, `useSettingsError` |
| `src/setup.ts`, `src/contextMenu.ts` | `setupUi` : langue des textes communs, menu du clic droit |
| `src/drafts.ts` | Saisie en cours : `useDirty`, `useDraft`, `hasDraft` |
| `src/Dialog.tsx` | Boîte de dialogue : cadre, nom pour VoiceOver, verrouillage |
| `src/Banner.tsx` | Bandeau d'erreur ou d'avertissement dans un écran ou une boîte |
| `src/Backdrop.tsx` | Fond d'une boîte de dialogue, fermée par un clic à côté ou par Échap ; ce qui est derrière ne répond plus |
| `src/escape.ts` | `useEscape` : Échap ferme seulement ce qui est au-dessus ; `dialogShown()` : une boîte est-elle ouverte ? |
| `src/DropZone.tsx` | Cadre affiché pendant un glisser de fichiers |
| `src/toast.tsx` | `showToast`, `hideToast` et `<Toaster />` |
| `src/UpdateNotes.tsx`, `src/notes.ts` | Notes de version bilingues |
| `src/updates/` | Mises à jour : logique, textes français et anglais, `UpdateRow`, `UpdateDialog`, `UpdateSettings` |
| `src/errors.ts` | `errorText(e)` : message lisible d'une erreur |
| `stylelint/index.cjs` | Refuse couleurs, rayons et tailles de texte écrits en dur |

## Utilisation dans une app

```json
"dependencies": { "aervorn-ui": "github:Aervorn/aervorn-ui#v0.3.20" }
```

Changer de version :
- **pnpm** : changer le numéro dans `package.json`, puis `pnpm install`.
- **npm** : `npm install "aervorn-ui@github:Aervorn/aervorn-ui#v0.3.20"`. Changer seulement `package.json` peut garder l'ancienne version, retenue dans `package-lock.json`.

Vérifier ensuite la version installée : `grep '"version"' node_modules/aervorn-ui/package.json`.

```css
@import "aervorn-ui/tokens.css";   /* dans src/styles/tokens.css, avant les variables de l'app */
@import "aervorn-ui/base.css";     /* dans src/styles/app.css */
```

```ts
import { Keys, Toaster, showToast, errorText, UpdateNotes } from "aervorn-ui";
```

Au démarrage, une fois par fenêtre, dans `src/main.tsx` avant le premier rendu :

```ts
import { Menu, PredefinedMenuItem } from "@tauri-apps/api/menu";
import { setupUi } from "aervorn-ui";

setupUi({ language: () => i18n.language, menu: { Menu, PredefinedMenuItem } });
```

`setupUi` donne la langue aux textes communs (« Abandonner la saisie ? », menu du clic droit) et installe ce menu, voir « Clic droit ».

Stylelint, à installer dans l'app (`aervorn-ui` ne fournit que la règle) :

```bash
pnpm add -D stylelint@^16 stylelint-declaration-strict-value@^1   # npm install -D … pour Nuvora
```

- `.stylelintrc.cjs` : `module.exports = { extends: ["aervorn-ui/stylelint"] };`
- `package.json`, dans `scripts` : `"lint:css": "stylelint \"src/**/*.css\""`

## Réglages

```tsx
import { Palette } from "lucide-react";
import { Segmented, SettingRow, SettingsGroup, SettingsPage, SettingsSection, Switch, UpdateSettings } from "aervorn-ui";

<SettingsPage title="Réglages" done="Terminé" onClose={close} windowButtons={!sidebarVisible}>
  <SettingsSection id="appearance" icon={Palette} title="Apparence" summary="Sombre · Français" defaultOpen>
    <SettingRow label="Apparence">
      <Segmented label="Apparence" value={appearance} options={[["system", "Système"], ["light", "Clair"], ["dark", "Sombre"]]} onChange={setAppearance} />
    </SettingRow>
    <SettingsGroup title="Lecture" />
    <SettingRow label="Résumer les articles" help="Avec Apple Intelligence, sur ce Mac.">
      <Switch label="Résumer les articles" checked={on} onChange={setOn} />
    </SettingRow>
  </SettingsSection>
  <UpdateSettings updater={updater} />
</SettingsPage>
```

- `SettingsPage` : tout l'écran, à placer dans un conteneur flex en colonne. Il fournit l'en-tête qui déplace la fenêtre, « Terminé », Échap et la zone qui défile ; l'app ne les refait pas. `windowButtons` laisse 86 px à gauche pour les boutons de la fenêtre quand la barre latérale est masquée. `SettingsList`, déjà compris, ne sert seul que dans un écran qui a son propre en-tête.
- `error` (dans `SettingsPage`) : bandeau rouge sous l'en-tête, visible sections repliées et page défilée, lu par VoiceOver. Pour une action des Réglages qui a échoué : `const [error, report] = useSettingsError()`, appelé dans l'écran qui affiche `<SettingsPage … error={error}>`. `report(message)` après un échec, `report(null)` avant l'essai suivant. Si une tâche échoue une fois les Réglages fermés, le message passe par un toast. `errorClose={{ label: "Fermer", onClose: … }}` ajoute une croix. Fermer le bandeau ne règle rien : si l'erreur dure, il doit revenir au prochain échec, même avec un message identique.
- `id` : nom stable, unique dans l'app. L'état ouvert ou replié est retenu dans `localStorage` (`settings-section:<id>`) ; `updates` est pris par `UpdateSettings`.
- `reveal` : déplie la section et la fait défiler à l'écran, pour un menu qui mène droit à elle (« Filtres… »). À `true` seulement dans ce cas, pas à l'ouverture normale des réglages.
- `tint` : `blue` (par défaut), `purple`, `orange`, `pink`, `yellow`, `teal`, `brown`, `gray`, `red` ou `green`. Le choix par sujet est dans `DESIGN.md`.
- Commandes possibles dans une ligne : `Segmented`, `Switch`, `Select`, `NumberField`, un champ de texte (`<input>`) ou un `.button`. Les quatre premières acceptent `disabled`. Hors d'une ligne (panneau, fenêtre), `<Segmented fill>` prend toute la largeur ; un libellé trop long y prend la place qu'il lui faut. `compact` réduit le texte à 12 px et la largeur des icônes à 28 px (au lieu de 34), pour un panneau étroit, une barre de filtres ou d'outils.
- `Segmented` avec des icônes : `options={[["grid", "Mosaïque", LayoutGrid], ["list", "Liste", Rows3]]}`. Seule l'icône s'affiche, avec un trait de 1,75 ; le libellé devient son infobulle et son nom pour VoiceOver.
- `<NumberField label="…" value={keep} min={1} max={100} onChange={setKeep} />` : petit nombre entier (64 px). Le champ peut être vidé avant de retaper ; `onChange` ne reçoit que des entiers entre `min` et `max`, à chaque frappe valable (`5` puis `50`). Une action lourde ne doit donc pas partir directement de là.
- Plusieurs champs enregistrés ensemble : `SettingsForm`, directement dans la section.

  ```tsx
  <SettingsForm onSubmit={save} action={<button className="button" disabled={!dirty}>Enregistrer</button>} help="Le symbole sert à lire le cours.">
    <SettingsField label="Symbole" width={110}><input value={symbol} onChange={…} /></SettingsField>
    <SettingsField label="Nom"><input value={name} onChange={…} /></SettingsField>
  </SettingsForm>
  ```

  Un seul champ à enregistrer : un `SettingRow` dans un `<form>`.
- `danger` : section des suppressions définitives (bordure, titre et icône rouges, sans `tint` à donner).
- `<StatusPill tone="success">Installé</StatusPill>` : état en lecture seule, à droite d'une ligne. `tone` : `success`, `warning`, `danger` ou `neutral` (par défaut).
- Résumé ou aide à signaler : `<span className="warning-text">` (à régler) ou `<span className="error-text">` (échec).
- `Select` et `Checklist` prennent leurs choix sous la même forme que `Segmented` (`[valeur, libellé]`, texte ou nombre). `Select` a une variante `wide` (340 px au lieu de 190) pour les libellés longs. `Checklist` se place directement dans la section, pas dans un `SettingRow`.
- **Une section repliée retire son contenu** : ce qui y est chargé ou saisi est perdu, et le résumé ne peut pas s'en servir. Les données utiles au résumé se chargent hors de la section, par exemple dans un hook appelé par l'écran des Réglages.

## Boîtes de dialogue

```tsx
<Dialog label="Supprimer ce dossier ?" onClose={() => setOpen(false)} locked={busy}>
  <h3>Supprimer ce dossier ?</h3>
  …
</Dialog>
```

- `label` : nom lu par VoiceOver, en général le titre de la boîte.
- `locked` : pendant une opération, ni Échap ni un clic à côté ne ferment la boîte. Les boutons sont à désactiver par l'app.
- `values` : les valeurs des champs, `values={[nom, couleur]}`. Dès qu'elles ne sont plus celles de l'ouverture, Échap et un clic à côté demandent « Abandonner la saisie ? ». Un bouton « Annuler » de l'app ferme sans demander. Les champs doivent être remplis avant l'ouverture, et la boîte retirée de la page quand elle se ferme (`{open && <Dialog …>}`).
- `dirty` : même effet, quand l'app sait elle-même si quelque chose a été saisi.
- `onSubmit` : la boîte devient un formulaire, validé avec Entrée ou un bouton `type="submit"` ; rien ne part si elle est verrouillée. Dans ce cas, les autres boutons (« Annuler ») ont besoin de `type="button"`.
- `top` : distance au haut de la fenêtre, en pixels ou en CSS (`top="18vh"`). Sans elle, la boîte est centrée.
- `keys` : touches propres à la boîte, `{ Enter: finish }` ou `{ Space: close }`, même si rien n'y a le clavier. Un bouton ou un champ choisi passe avant, et rien ne part si la boîte est verrouillée ou recouverte. Pour valider un champ, c'est `onSubmit`.
- `width`, `className` : largeur en pixels, classe ajoutée à `dialog`. `.dialog` a un aspect de base (440 px, titre `<h2>` ou `<h3>`), que l'app peut changer dans son CSS.
- Boutons : dans `<div className="dialog-actions">`, enfant direct de la boîte et en dernier. Une boîte plus haute que la fenêtre défile, et ses boutons restent visibles en bas. Un `<Banner>` placé en premier dans ce bloc s'affiche au-dessus d'eux. Une app qui change la marge intérieure de `.dialog` (20 px) adapte aussi ce bloc.

`Backdrop` seul, sans cadre, sert à ce qui ne ressemble pas à une boîte (aperçu d'image, palette). Il fournit le fond, le clic à côté et Échap, et accepte `top`, `keys` et `className` (ajoutée au fond) ; l'app ajoute alors `role="dialog"`, `aria-modal` et `aria-label` à son contenu.

Tant qu'une boîte ou la fenêtre de mise à jour est ouverte, elle seule répond : tout ce qui est derrière est inactif (`inert`), au clavier (Tab compris) comme au clic. Elle prend le clavier à l'ouverture, sauf si un de ses champs l'a déjà (`autoFocus`), et le rend en se fermant. L'app n'a rien à ajouter, mais :
- **Raccourcis et menu de macOS** (⌘ , …) : ils ne passent pas par la page, `inert` ne les arrête pas. L'app vérifie `dialogShown()` avant de changer d'écran, sinon la boîte peut disparaître avec lui : `if (!dialogShown()) setScreen("settings")`. La fonction répond aussi « oui » pendant une progression bloquante. À appeler au moment de l'action, pas pendant le rendu.
- **Collage et dépôt de fichiers** : `inert` n'arrête pas non plus un écouteur `paste` posé sur `window`, ni les fichiers déposés dans la fenêtre (événement de Tauri). Ces deux écouteurs vérifient eux aussi `dialogShown()`.
- **Menu ou aperçu ouvert depuis une boîte** mais placé ailleurs dans la page (`createPortal`) : il lui faut `useEscape(onClose, "menu")`, sinon il est inactif aussi.
- Les toasts restent actifs, et une boîte ouverte dans un écran masqué (`hidden`) ne bloque rien.

### Échap

Échap ferme seulement ce qui est au-dessus, même si cela refuse de se fermer. `Backdrop`, `SettingsPage` et `UpdateDialog` s'en occupent : une app n'ajoute aucun écouteur pour eux.

- Menu, aperçu, formulaire ouvert dans un écran : `useEscape(onClose)`, ou `useEscape(onClose, "menu")` pour un menu. Fermé : `useEscape(open && close)`.
- Progression qui bloque l'app : `useEscape(() => undefined, "progress")`. Échap ne ferme alors ni elle, ni ce qui est derrière. Tant qu'elle est affichée :
  - `Backdrop`, `SettingsPage` et `UpdateDialog` restent visibles derrière, sans clavier ni clic (`inert`). Le clavier leur revient à la fin. L'app n'a rien à ajouter ;
  - une mise à jour déjà installée attend la fin de la tâche pour relancer l'app ;
  - le contenu propre à l'app (liste, grille, raccourcis) n'est **pas** couvert : c'est à elle de l'ignorer pendant la tâche ;
  - une confirmation (`Backdrop`) ne peut pas s'ouvrir au-dessus d'elle.
- Niveaux, du dessous vers le dessus : `screen`, `dialog` (par défaut), `update` (réservé à `UpdateDialog`), `progress`, `menu`.
- Champ qui se sert d'Échap (renommer, enregistrer un raccourci, vider une recherche) : `e.preventDefault()` dans son `onKeyDown`, sinon la touche ferme aussi ce qui l'entoure.
- Un écouteur d'Échap posé sur `window` ne reçoit la touche que si rien n'est ouvert.

### Ordre d'affichage

Du dessous vers le dessus. Une app utilise ces variables, sans écrire le nombre :

| Variable | Valeur | Élément |
| --- | --- | --- |
| `--z-dialog` | 90 | Boîtes de dialogue (`Backdrop`) |
| `--z-update` | 92 | Fenêtre de mise à jour |
| `--z-progress` | 93 | Progression qui bloque l'app et ne se ferme pas au clic (sans `Backdrop`) |
| `--z-toast` | 95 | Toasts |
| `--z-menu` | 100 | Menus de l'app : contextuels et déroulants |

Le contenu ordinaire de l'app reste sous 90.

Tout menu fermé par `useEscape(…, "menu")` s'affiche en `--z-menu`, même un petit menu déroulant d'une barre d'outils. Sinon, une boîte ouverte par-dessus le cache, et Échap ferme le menu caché au lieu de la boîte. Aucun de ses conteneurs ne doit avoir un `z-index` plus bas : il y resterait enfermé.

### Saisie en cours

- Dans une boîte : `<Dialog values={[date, montant]}>` suffit.
- `useDirty([date, montant])` : hors d'une boîte, vrai dès que les valeurs ne sont plus celles de l'ouverture. À appeler dans le composant qui s'ouvre et se ferme avec la saisie.
- `useDraft(actif)` : signale une saisie hors d'une boîte (formulaire des Réglages, champ d'un écran). `Dialog` le fait déjà.
- **Champ enregistré en le quittant** (`onBlur`) : un raccourci, le menu de macOS ou Échap peuvent changer d'écran pendant la saisie. Le champ disparaît alors sans `onBlur`, et le texte est perdu. L'app l'enregistre donc avant de changer d'écran : au plus simple, `if (document.activeElement instanceof HTMLElement) document.activeElement.blur();`.
- `hasDraft()` : une saisie est-elle en cours quelque part ? Pour ne pas relancer l'app dessus :

```ts
beforeRelaunch: async () => {
  if (hasDraft()) throw new Error("une saisie est en cours. Enregistre-la ou annule-la.");
},
```

## Clic droit

Avec `setupUi`, le menu de la page web (Recharger, Inspecter, Services…) n'apparaît plus jamais. À la place, un menu de macOS, en français ou en anglais :

| Où | Commandes |
| --- | --- |
| Champ de saisie | Couper, Copier, Coller, Tout sélectionner |
| Champ en lecture seule | Copier, Tout sélectionner |
| Mot de passe | Coller, Tout sélectionner |
| Texte sélectionné | Copier |
| Ailleurs | rien |

- Un menu propre à l'app passe avant : son `onContextMenu` appelle `e.preventDefault()`. Sur un champ de saisie, il laisse plutôt passer le clic, pour garder Copier et Coller.
- L'app ne pose aucun autre écouteur `contextmenu` général, et retire le sien s'il existe.
- Les corrections d'orthographe proposées par macOS disparaissent avec le menu d'origine.
- Permission nécessaire : `core:default` (ou `core:menu:default`), pour chaque fenêtre. Une page externe affichée dans sa propre vue web n'est pas concernée.
- Pour inspecter la page en développement : ⌥⌘I.

## Bandeau

```tsx
<Banner action={<button className="button" onClick={openSettings}>Ouvrir les réglages</button>}>
  macOS bloque l'accès à Safari.
</Banner>

<Banner tone="warning" onClose={dismiss} closeLabel="Fermer">3 favoris sont encore à trier.</Banner>
```

Message lié à un écran, en haut de celui-ci, ou à une boîte de dialogue, au-dessus de ses boutons. `Banner` n'a aucune marge autour de lui : l'app ajoute la sienne dans les deux cas. `tone` : `error` (rouge, par défaut) pour un échec ou un accès refusé, `warning` (orange) pour ce qui reste à régler. `onClose` et `closeLabel`, ensemble, ajoutent une croix. `title` : infobulle, pour le détail technique d'une erreur. Dans les Réglages, passer par `error` de `SettingsPage`.

## Zone de dépôt de fichiers

```tsx
{dropping && <DropZone title="Dépose tes icônes" help="Elles seront ajoutées à la bibliothèque" />}
```

`DropZone` remplit son conteneur s'il est en `position: relative`, sinon toute la fenêtre. Sans texte, la teinte est légère et le contenu reste visible ; avec un texte, le fond est presque opaque.

## Mises à jour

L'app crée un seul `updater`, par exemple dans `src/updater.ts` :

```ts
import { getIdentifier, getVersion } from "@tauri-apps/api/app";
import { relaunch } from "@tauri-apps/plugin-process";
import { check } from "@tauri-apps/plugin-updater";
import { createUpdater, pluginBackend } from "aervorn-ui";
import i18n from "./i18n";

export const updater = createUpdater({
  name: "Glypho",
  backend: pluginBackend(check, relaunch),
  version: getVersion,
  identifier: getIdentifier,
  dev: import.meta.env.DEV || import.meta.env.TAURI_ENV_DEBUG === "true",
  language: () => i18n.language,
});
```

`tauri build --debug` construit la page comme pour une version publiée : `import.meta.env.DEV` y vaut `false`. Pour que la mise à jour y soit coupée aussi, `vite.config.ts` doit laisser passer la variable de Tauri :

```ts
envPrefix: ["VITE_", "TAURI_ENV_DEBUG"],
```

Puis, dans l'interface :

| Où | Quoi |
| --- | --- |
| Au lancement, une fois les réglages lus | `useEffect(() => updater.start(), [])` |
| Pied de la barre latérale, sous Réglages | `<UpdateRow updater={updater} />` |
| Racine de l'app | `<UpdateDialog updater={updater} />` et `<Toaster />` |
| Réglages, dernière section de `SettingsPage` | `<UpdateSettings updater={updater} />` |
| Menu « Rechercher les mises à jour… » | `updater.check("request")` |

Ces composants se redessinent avec leur parent : il doit suivre la langue (`useTranslation`).

Options utiles à certaines apps :
- `beforeRelaunch` : à faire avant la relance, une fois finie une éventuelle progression bloquante (Nuvora y enregistre le canvas ouvert). Une erreur annule la relance, et l'app propose « Relancer X » sans retélécharger. Son message s'affiche tel quel, suivi de « Clique ensuite sur « Relancer X ». » : il donne seulement la cause et ce qu'il faut faire avant (« une écriture est en cours. Attends la fin. »), **sans** dire de cliquer sur « Relancer X ».
- `previousAuto` : l'ancien réglage de recherche automatique, repris une seule fois.
- `backend` : des commandes Rust à la place des plugins (`check`, `install`, `relaunch`). La recherche est limitée à 30 s, les erreurs du plugin sont renvoyées telles quelles (la bibliothèque les reconnaît et les traduit), et l'installation ne relance pas l'app : c'est une commande à part.
- `notify` et `clearNotify` : afficher et retirer les messages brefs ailleurs que dans le toast commun. À fournir ensemble.
- `updater.checkIfDue()` : à appeler quand Rust le demande, si la fenêtre peut rester masquée (voir « Côté Rust »).

L'app a besoin de `lucide-react` (sauf si elle n'importe que `aervorn-ui/updates`), des plugins `updater` et `process`, et des permissions `updater:default` et `process:allow-restart`. Une app sans barre latérale (LabPanel) peut importer la logique et les textes seuls, depuis `aervorn-ui/updates` : `createUpdater`, `useUpdater`, `isBusy`, `progressLabel`, `notesFor`, `parseNotes`.

## Tests avec Vitest

Le paquet est publié en TypeScript. Une app qui teste du code important `aervorn-ui` doit demander à Vitest de le transformer, dans `vite.config.ts` :

```ts
test: { server: { deps: { inline: ["aervorn-ui"] } } },
```

## Côté Rust

Le modèle contient `fonts.rs` (liste des polices installées) et la commande `reveal_data_folder` ; à copier dans le `src-tauri` d'une app qui ne les a pas.

### Revenir au premier plan après une mise à jour

Depuis sa version 2.12.6, Tauri relance l'app avec `open -n -g`, et `-g` la laisse derrière les autres fenêtres. `relaunch.rs` la rouvre sans `-g` ; si ça échoue, Tauri la relance à sa façon. À copier depuis le modèle (`src-tauri/src/relaunch.rs`), puis à appeler dans `lib.rs` :

```rust
mod relaunch;

// `.run(tauri::generate_context!())` ne donne pas accès à ces événements : il faut `.build(…)` puis `.run(…)`
.build(tauri::generate_context!())
.expect("erreur au lancement de l'app")
.run(|app, event| match event {
    tauri::RunEvent::ExitRequested { code, .. } => relaunch::exit_requested(code),
    tauri::RunEvent::Exit => relaunch::on_exit(app), // en dernier : ce que l'app enregistre en quittant passe avant
    _ => {}
});
```

Rien ne change côté page. Une commande Rust qui relance l'app doit appeler `app.request_restart()` : appelé depuis le fil principal, `app.restart()` saute ces événements.

> [!WARNING]
> `relaunch.rs` ouvre la nouvelle instance avant que l'ancienne soit terminée. Dans une app qui n'autorise qu'une instance, si la nouvelle s'arrête dès qu'elle en voit une autre, les deux se ferment et l'app ne revient pas. La nouvelle doit d'abord attendre la fin de l'ancienne, avec une limite de temps. Exemple : `src-tauri/src/single_instance.rs` de Flux.

### Chercher toutes les 24 h, fenêtre masquée

Une app qui reste ouverte sans fenêtre (barre des menus, Dock) voit les minuteries de sa page suspendues par macOS au bout de quelques minutes. Rust lui rappelle donc de regarder l'heure ; la page décide seule s'il faut chercher. Déjà dans le modèle :

```rust
// Dans un fil à part, lancé depuis `setup`. Attendre d'abord : la page fait elle-même la recherche du lancement.
loop {
    std::thread::sleep(Duration::from_secs(5 * 60));
    let _ = app.emit("update-due", ());
}
```

```ts
useEffect(() => {
  const un = listen("update-due", () => updater.checkIfDue());
  return () => void un.then((f) => f());
}, []);
```

**App à plusieurs fenêtres** (panneau rapide, barre des menus…) : `app.emit` prévient toutes les fenêtres. Seule la fenêtre principale doit chercher, il faut donc viser les deux côtés ; le `listen` général reçoit aussi les événements destinés aux autres fenêtres.

```rust
let _ = app.emit_to("main", "update-due", ());
```

```ts
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";

const un = getCurrentWebviewWindow().listen("update-due", () => updater.checkIfDue());
```

## Vérifier

`npm install && npm run check` (TypeScript + stylelint), puis `npm test` (comportement des mises à jour).

## État

Le paquet est publié sur GitHub (`Aervorn/aervorn-ui`, public) et utilisé par les 6 apps (Navloom, Nuvora, Flux, Glypho, Vestora, Cairn). LabPanel n'en prend que `aervorn-ui/updates`, sans les styles ni les composants. Le modèle d'app a son propre dépôt privé, `Aervorn/aervorn-app-template` (marqué « Template repository », dossier local `~/Developer/aervorn-app-template`) : c'est là qu'on le modifie.
