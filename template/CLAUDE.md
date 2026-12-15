# Nouvelle app Aervorn

Ce dépôt est le modèle des apps macOS Aervorn (Tauri 2 + React/TypeScript). Une nouvelle app part de ce squelette : on ne repart pas de zéro.

## À lire avant de toucher à l'interface

Le langage visuel est dans le paquet **`aervorn-ui`** (dépôt public `Aervorn/aervorn-ui`). Lis d'abord :
- `DESIGN.md` : les règles (barre latérale, mises à jour, erreurs, À propos, Réglages, boutons).
- `README.md` : le contenu du paquet et son utilisation.

Si le paquet est déjà installé : `node_modules/aervorn-ui/DESIGN.md`. Sinon : https://github.com/Aervorn/aervorn-ui. En cas de doute entre le texte et le code, le code de `aervorn-ui` fait foi.

## Règles à ne pas enfreindre

- **Couleurs, rayons, tailles de texte, ombres : toujours une variable** de `tokens.css` (`var(--accent)`, `var(--radius-m)`, `var(--text-s)`…). Jamais de `#fff`, `12px` ou `rgba()` dans le CSS de l'app, sauf dans son propre `src/styles/tokens.css`.
- Chaque couleur est écrite `light-dark(clair, sombre)`.
- Les composants communs viennent d'`aervorn-ui` (`Keys`, `Toaster`, `showToast`, `errorText`, `UpdateNotes`). On ne les recopie pas dans l'app.
- Une variable ou une couleur qui n'existe que dans cette app reste dans le `tokens.css` de l'app, pas dans `aervorn-ui`.
- Jamais de `String(e)` affiché tel quel : passer par `errorText`.
- Textes de l'interface en français et en anglais (`src/locales/fr.json` et `en.json`).

## Vérifier

```
pnpm install
pnpm lint:css   # stylelint : doit finir à 0 avertissement
pnpm build      # TypeScript + build
```

Ne pas considérer le travail fini tant que `lint:css` n'est pas propre.

## Modifier `aervorn-ui` lui-même

Ça se fait dans son dépôt, pas ici : change le paquet, monte la version (tag `v0.x.y`), puis mets à jour la dépendance dans chaque app et relance `pnpm lint:css`.
