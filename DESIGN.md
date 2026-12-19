# Langage visuel des apps Aervorn

Ce fichier est le **résumé** à relire avant de toucher à l'interface. Le détail (captures, historique des choix) est dans Trilium ; en cas de doute, c'est le code de `aervorn-ui` qui fait foi.

Une app nouvelle part du dépôt modèle `Aervorn/aervorn-app-template`. Une app existante importe `aervorn-ui/tokens.css` puis `aervorn-ui/base.css`.

## Règles

**Couleurs, rayons, tailles de texte, ombres : toujours une variable** de `tokens.css` (`var(--accent)`, `var(--radius-m)`, `var(--text-s)`…). Jamais de `#fff`, `12px` ou `rgba()` dans le CSS d'une app, sauf dans son propre `tokens.css`. La règle stylelint `aervorn-ui/stylelint` le vérifie (`pnpm lint:css`) ; elle donne des avertissements tant que l'app n'est pas propre.

**Clair et sombre** : chaque couleur est écrite `light-dark(clair, sombre)`. L'apparence forcée passe par `data-appearance` sur `<html>`.

**Barre latérale** (250 px)
- Pas de nom d'app en haut : l'espace sous les feux de la fenêtre reste libre.
- Rangées de 30 px, icônes Lucide de 15 px (trait 1,75), libellés de section en petites capitales.
- Pied, de haut en bas : Réglages (avec les touches `⌘ ,`), Mises à jour / Version, puis la carte de l'app. La carte est cliquable et montre les données dans le Finder.
- Le repli en rail d'icônes n'existe que dans Nuvora.

**Mises à jour**
- Libellé au repos « Mises à jour » ; après une recherche réussie, « X est à jour » ; s'il y a une version : ligne en accent avec un point et « Mise à jour x ». La version de l'app est à droite de la ligne, sauf quand une mise à jour existe.
- Aucune fenêtre au lancement : seule la ligne change. Le dialogue s'ouvre en cliquant la ligne ; il montre les notes de version (`UpdateNotes`).
- En développement, les mises à jour sont désactivées : la ligne devient un « Version x.y.z » fixe.
- Notes de version : `latest.json` contient les deux langues, `<!-- lang:en -->` puis `<!-- lang:fr -->`, tirées de la section `### <version>` de chaque README.

**Erreurs et confirmations**
- Erreur liée à une vue : bandeau dans la vue.
- Confirmation brève (« Copié », « Sauvegarde faite ») : toast (`showToast`), en bas au centre.
- Boîte de dialogue : seulement pour confirmer une suppression.
- Jamais de `String(e)` affiché tel quel : passer par `errorText`.

**Fenêtre À propos** : 380 px, titre de 26 px, bloc « Tes données restent sur ton Mac » avec un texte **exact** sur ce que l'app envoie (ou non) sur Internet, crédits, lien vers le code source.

**Réglages** : écran (pas une fenêtre modale), cartes rangées en **colonnes explicites** de hauteurs proches, jamais en rangées (elles laissent des trous). Choix de la police : liste des polices installées + une phrase d'exemple dessous, sans texte d'aide. Apparence (Système / Clair / Sombre) et Langue (Système / Français / English) : sélecteurs segmentés `.segmented` de `base.css`, jamais une liste déroulante ; le premier choix s'appelle « Système » dans les deux.

**Boutons** : 28 px de haut, 12 px de marge latérale, variantes `.button`, `.primary`, `.danger`, `.plain`. **Menus contextuels** : 210 px de large, 4 px de marge intérieure.

**Couleurs sémantiques propres à une app** (Echo et Ferry dans Navloom, par exemple) : des variables dans le `tokens.css` de l'app, pas dans `aervorn-ui`.

## Quand tu modifies `aervorn-ui`

1. Change le paquet, puis monte la version (tag `v0.x.y`).
2. Dans chaque app : mets à jour la dépendance, lance `pnpm lint:css` et regarde les captures.
3. Une variable qui n'existe que dans une app reste dans cette app.
