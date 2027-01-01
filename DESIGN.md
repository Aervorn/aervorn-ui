# Langage visuel des apps Aervorn

Ce fichier est le **résumé** à relire avant de toucher à l'interface. Le détail (captures, historique des choix) est dans Trilium ; en cas de doute, c'est le code de `aervorn-ui` qui fait foi.

Une app nouvelle part du dépôt modèle `Aervorn/aervorn-app-template`. Une app existante importe `aervorn-ui/tokens.css` puis `aervorn-ui/base.css`.

## Règles

**Couleurs, rayons, tailles de texte, ombres : toujours une variable** de `tokens.css` (`var(--accent)`, `var(--radius-m)`, `var(--text-s)`…). Jamais de `#fff`, `12px` ou `rgba()` dans le CSS d'une app, sauf dans son propre `tokens.css`. La règle stylelint `aervorn-ui/stylelint` le vérifie (`pnpm lint:css`) ; elle donne des avertissements tant que l'app n'est pas propre.

**Clair et sombre** : chaque couleur est écrite `light-dark(clair, sombre)`. L'apparence forcée passe par `data-appearance` sur `<html>`.

**Barre latérale** (250 px)
- Pas de nom d'app en haut : l'espace sous les feux de la fenêtre reste libre.
- Rangées de 30 px sans bordure, 8 px de marge latérale, icônes Lucide de 15 px (trait 1,75), libellés de section en petites capitales.
- Pied, de haut en bas : Réglages (avec les touches `⌘ ,`), Mises à jour / Version, puis la carte de l'app. La carte est cliquable et montre les données dans le Finder.
- Le repli en rail d'icônes n'existe que dans Nuvora.

**Mises à jour** : identiques dans toutes les apps, textes et erreurs compris. La logique, les textes et les trois éléments (`UpdateRow`, `UpdateDialog`, `UpdateSettings`) viennent d'`aervorn-ui` ; une app n'en recopie rien et n'en change pas le style.
- **Recherche automatique** : 4 s après chaque lancement, puis 24 h après la dernière réussite ; nouvel essai une heure après un échec. Elle continue fenêtre masquée (`README.md`, « Côté Rust »). Elle se coupe dans les Réglages. Seule la ligne de la barre latérale change : aucune fenêtre ne s'ouvre toute seule, une erreur reste silencieuse.
- **Ligne** (pied de la barre latérale, sous Réglages) : « Mises à jour » au repos, « Recherche… », « X est à jour », ou « Mise à jour x » en accent avec un point. La version de l'app est à droite, sauf quand une mise à jour est proposée. Un clic lance la recherche, ou ouvre la fenêtre si une version est trouvée.
- **Menu de l'app et Réglages** : le résultat est toujours annoncé. Une version trouvée ouvre la fenêtre ; « à jour » et les erreurs passent par un toast. Dans le menu, « Rechercher les mises à jour… » est juste sous « À propos ».
- **Fenêtre** : version proposée, version installée, notes de version (`UpdateNotes`), « Plus tard » et « Installer et relancer ». Échap ou un clic à côté la ferment.
- **Installation** : la fenêtre se ferme, la ligne et le bouton des Réglages montrent « Téléchargement… 40 % » puis « Installation… » et ne répondent plus. En cas d'échec, un toast donne la cause et la mise à jour reste proposée.
- **Relance annulée** : si la mise à jour est installée mais que l'app n'a pas pu se relancer, la ligne et le bouton des Réglages deviennent « Relancer X », et la fenêtre « Mise à jour installée ». Le message donne la cause, puis dit de cliquer sur « Relancer X ». Rien n'est retéléchargé, et la recherche s'arrête jusqu'à la relance.
- **Tâche longue en cours** (progression bloquante) : l'app attend sa fin avant de se relancer.
- **Après la relance**, l'app revient au premier plan. Tauri seul la laisse derrière les autres fenêtres : voir `relaunch.rs` dans la section « Côté Rust » de `README.md`.
- **Barre latérale réduite en icônes** (Nuvora seulement) : `UpdateRow` n'y est pas. Un point de 7 px en `var(--accent)`, en haut à droite de l'icône Réglages, signale une version trouvée, en cours d'installation ou à relancer (`found` ou `installed`). L'infobulle de l'icône est complétée par `availableRow(version)`, ou `relaunch(nom)` s'il ne reste qu'à relancer. Le clic ouvre les Réglages, comme d'habitude.
- **Section des Réglages** : toujours la dernière. Repliée, elle affiche la version, ou « Mise à jour x » si une version est trouvée.
- **Développement et versions de test** (identifiant en `.test`, ou compilation avec `tauri build --debug`) : rien n'est cherché, la ligne devient un « Version x.y.z » fixe.
- **Notes de version** : `latest.json` contient les deux langues, `<!-- lang:en -->` puis `<!-- lang:fr -->`, tirées de la section `### <version>` de chaque README.
- LabPanel et HookBar gardent leur propre interface, avec le même comportement et les mêmes textes. LabPanel les prend dans `aervorn-ui/updates`. HookBar (Swift, Sparkle) a ces différences :
  - la première recherche part dès le lancement, pas après 4 s ;
  - tant qu'une version trouvée automatiquement attend une réponse, il n'y a pas d'autre recherche ;
  - « Dernière recherche » compte aussi les recherches échouées ;
  - la fenêtre, la progression et les erreurs sont celles de Sparkle, avec ses textes (« Pas maintenant », « Ignorer cette version ») ;
  - `SUAllowsAutomaticUpdates` doit rester à `false`, sinon Sparkle peut installer sans demander.

**Erreurs et confirmations**
- Erreur liée à une vue : bandeau dans la vue (`Banner`), **rouge** pour un échec ou un accès refusé, **orange** pour ce qui manque ou reste à régler. Dans les Réglages : `error` de `SettingsPage`, sous l'en-tête, visible sections repliées ; un toast si la tâche échoue une fois les Réglages fermés (`useSettingsError`).
- Confirmation brève (« Copié », « Sauvegarde faite ») : toast (`showToast`), en bas au centre.
- Boîte de dialogue : seulement pour confirmer une suppression ou proposer une mise à jour.
- Un clic à côté d'une boîte de dialogue la ferme, à l'appui et sur le fond seulement : utiliser `Dialog`, ou `Backdrop` pour ce qui n'a pas de cadre (aperçu, palette). Avec `onClick`, sélectionner le texte d'un champ et relâcher hors de la boîte la fermerait.
- Tant qu'une boîte est ouverte, ce qui est derrière ne répond plus (Tab compris). Un raccourci, le menu de macOS, un collage ou un dépôt de fichiers n'agit pas derrière elle : vérifier `dialogShown()`.
- **Saisie non enregistrée** : Échap ou un clic à côté demande « Abandonner la saisie ? » (`values` de `Dialog`) ; « Annuler » ferme sans demander.
- **Échap** ferme seulement ce qui est au-dessus : menu, puis fenêtre de mise à jour, puis boîte, puis écran. Une progression qui bloque l'app retient la touche, et ce qui est derrière ne répond plus, ni au clavier ni au clic. Une boîte qui ne peut pas se fermer garde la touche pour elle.
- Jamais de `String(e)` affiché tel quel : passer par `errorText`.

**Fenêtre À propos** : 380 px, titre de 26 px, bloc « Tes données restent sur ton Mac » avec un texte **exact** sur ce que l'app envoie (ou non) sur Internet, crédits, lien vers le code source. Ce texte cite **GitHub**, contacté pour les mises à jour, et chaque autre service contacté ; il change en même temps que l'app.

**Réglages** : écran (pas une fenêtre modale), **une seule colonne** centrée (720 px au plus) de sections dépliables. L'en-tête porte le titre et « Terminé », qui ferme l'écran comme Échap. Tout vient d'`aervorn-ui` (`SettingsPage`, `SettingsSection`, `SettingRow`…) ; une app n'en refait pas le style.
- **Section** : icône Lucide de 17 px teintée, titre, et à droite un **résumé** des valeurs essentielles quand elle est repliée. Plusieurs peuvent être ouvertes à la fois, et l'app retient lesquelles. À la première ouverture, seule la première section est dépliée.
- **Couleur des icônes** : une par section, sans répétition dans un même écran. Un même sujet garde la même couleur dans toutes les apps :

  | `tint` | Sujet |
  | --- | --- |
  | `blue` | Général, Apparence |
  | `purple` | Lecture, affichage |
  | `orange` | Le cœur de l'app (Flux, Archivage…) |
  | `pink` | Filtres, vidéos ou autre sujet propre à l'app |
  | `yellow` | Notifications, alertes, vérifications |
  | `teal` | Synchronisation, capture, lien avec d'autres apps |
  | `brown` | Sauvegarde |
  | `gray` | Import et export, avancé |
  | `red` | Zone de danger, rien d'autre |
  | `green` | Mises à jour, rien d'autre (posé par `UpdateSettings`) |

  Si deux sections d'une app tombent sur la même couleur, la moins importante prend une couleur libre.
- **Une ligne par réglage** : nom à gauche, commande à droite. Aide facultative sous le nom, en une phrase courte ; elle dit ce que le nom ne dit pas déjà. Une section longue se découpe avec `SettingsGroup`.
- **Oui ou non** : un interrupteur (`Switch`), pas une case à cocher ; les cases restent pour cocher plusieurs éléments d'une liste (`Checklist`). **Deux à quatre choix courts** : `Segmented`. **Au-delà** : une liste déroulante (`Select`), pas une grille de cartes ni une longue liste. **Petit nombre entier** : `NumberField`. **Plusieurs champs enregistrés ensemble** : `SettingsForm`.
- **À signaler** : ce qui demande une action se voit dans le résumé et dans l'aide. Orange (`.warning-text`) si quelque chose manque ou reste à régler ; rouge (`.error-text`) si une opération a échoué ou si macOS a refusé l'accès.
- **État en lecture seule** (« Installé », « Inactive ») : `StatusPill`, à droite de la ligne.
- **Suppressions définitives** : une section à part (`danger`), juste avant « Mises à jour ». Toujours une confirmation.
- **Mises à jour** : dernière section.

Choix de la police : liste des polices installées + une phrase d'exemple dessous, sans texte d'aide. Apparence (Système / Clair / Sombre) et Langue (Système / Français / English) : sélecteurs `Segmented`, jamais une liste déroulante ; le premier choix s'appelle « Système » dans les deux.

**Emoji affiché seul** (icône d'un dossier, d'un canvas, d'une étiquette) : `font-family: var(--font-system)`, qui reste la police de macOS quel que soit le choix de l'utilisateur. Jamais « Apple Color Emoji », ni `--font-ui` ou `--font-canvas` : certains emoji figent alors l'app 0,5 à 1 seconde chacun (constaté dans Nuvora).

**Boutons** : 28 px de haut, 12 px de marge latérale, variantes `.button`, `.primary`, `.danger`, `.plain`. Action légère à côté d'un texte (« Activer », « Actualiser ») : `.link-button`. **Clic droit** : jamais le menu de la page web (Recharger, Inspecter…). Le menu de l'app s'il y en a un, sinon les seules commandes de texte (Couper, Copier, Coller, Tout sélectionner) dans un champ ou sur du texte sélectionné, et rien ailleurs : `setupUi`. **Menus contextuels** propres à l'app : 210 px de large, 4 px de marge intérieure.

**Glisser de fichiers** : `DropZone`, à 6 px du bord, pointillés de 2 px à la couleur du thème. Le fond est presque opaque seulement s'il y a un texte.

**Couleurs sémantiques propres à une app** (Echo et Ferry dans Navloom, par exemple) : des variables dans le `tokens.css` de l'app, pas dans `aervorn-ui`.

## Quand tu modifies `aervorn-ui`

1. Change le paquet, puis monte la version (tag `v0.x.y`).
2. Dans chaque app : mets à jour la dépendance, lance `pnpm lint:css` et regarde les captures.
3. Une variable qui n'existe que dans une app reste dans cette app.
