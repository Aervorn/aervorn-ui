# aervorn-ui

Langage visuel commun des apps macOS Aervorn (Navloom, Nuvora, Flux, Glypho, Vestora) : tokens CSS, styles de base, petits composants React, règle stylelint. Lis d'abord [DESIGN.md](DESIGN.md).

## Contenu

| Fichier | Rôle |
| --- | --- |
| `src/tokens.css` | Variables : couleurs `light-dark()`, tailles, rayons, ombres, polices |
| `src/base.css` | Réinitialisation, boutons, touches de raccourci, À propos, toast, notes de version |
| `src/Keys.tsx` | Raccourci dessiné en touches séparées (`⌘ ,`) |
| `src/toast.tsx` | `showToast` et `<Toaster />` |
| `src/UpdateNotes.tsx`, `src/notes.ts` | Notes de version bilingues |
| `src/errors.ts` | `errorText(e)` : message lisible d'une erreur |
| `stylelint/index.cjs` | Refuse couleurs, rayons et tailles de texte écrits en dur |
| `template/` | Squelette d'app Tauri + React à copier pour une nouvelle app (à sortir dans son propre dépôt GitHub « modèle ») |

## Utilisation dans une app

```json
"dependencies": { "aervorn-ui": "github:Aervorn/aervorn-ui#v0.1.3" }
```

```css
@import "aervorn-ui/tokens.css";   /* dans src/styles/tokens.css, avant les variables de l'app */
@import "aervorn-ui/base.css";     /* dans src/styles/app.css */
```

```ts
import { Keys, Toaster, showToast, errorText, UpdateNotes } from "aervorn-ui";
```

Stylelint : `.stylelintrc.cjs` avec `module.exports = { extends: ["aervorn-ui/stylelint"] };`

## Côté Rust

Le modèle contient `fonts.rs` (liste des polices installées) et la commande `reveal_data_folder` ; à copier dans le `src-tauri` d'une app qui ne les a pas.

## Vérifier

`npm install && npm run check` (TypeScript + stylelint).

## État

Le paquet est publié sur GitHub (`Aervorn/aervorn-ui`, public) et utilisé par les 5 apps (Navloom, Nuvora, Flux, Glypho, Vestora). Le dossier `template/` est aussi publié dans le dépôt privé `Aervorn/aervorn-app-template`, avec son `CLAUDE.md` : après un changement de `template/` ici, recopie-le là-bas.
