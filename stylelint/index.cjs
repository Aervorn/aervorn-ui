/* aervorn-ui · garde-fou : pas de couleur, de rayon ni de taille de texte écrits « en dur » dans le CSS d'une app.
   Les valeurs viennent des variables de tokens.css (`var(--…)`). Les fichiers de variables sont exemptés.

   Utilisation, dans le .stylelintrc.cjs d'une app :
     module.exports = { extends: ["aervorn-ui/stylelint"] };

   Les règles sont des avertissements (elles n'arrêtent pas la compilation) ; passe `severity` à "error" dans l'app
   quand tout est propre. */
module.exports = {
  plugins: ["stylelint-declaration-strict-value"],
  rules: {
    "scale-unlimited/declaration-strict-value": [
      ["/color$/", "fill", "stroke", "border-radius", "font-size", "box-shadow"],
      {
        // Valeurs sans équivalent en variable : neutres, ou formes qui ne dépendent pas du thème
        ignoreValues: [
          "transparent", "currentColor", "inherit", "initial", "unset", "none", "0", "auto", "50%", "100%", "999px", "9999px",
          // Formes et titres d'illustration : rayons de 1 à 3 px (puces, barres), rayons en %, tailles de 16 px et plus, em/rem, calc()
          "/^[1-3]px$/", "/^\\d+%$/", "/^(1[6-9]|[2-9]\\d)px$/", "/^[\\d.]+r?em$/", "/^calc\\(/",
          // Teintes dérivées d'une variable (`color-mix(... var(--accent) ...)`), anneaux de focus et ombres internes, déjà bâtis sur des tokens
          "/^color-mix\\(.*var\\(--/", "/^var\\(--[\\w-]+\\),?$/", "inset", "/^[0-4](\\.\\d+)?px,?$/",
        ],
        // `light-dark(...)` et `rgb(...)` écrits en dur sont refusés (`color-mix` n'est accepté que s'il part d'un `var(--…)`) ; `var(--…)` seul passe
        ignoreFunctions: false,
        disableFix: true,
        severity: "warning",
        message: "Utilise une variable de tokens.css (var(--…)) plutôt que la valeur « ${value} » pour ${property}.",
      },
    ],
  },
  overrides: [
    // Les fichiers qui définissent les variables ont le droit d'écrire les valeurs
    { files: ["**/tokens.css", "**/tokens/*.css"], rules: { "scale-unlimited/declaration-strict-value": null } },
  ],
};
