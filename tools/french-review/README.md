# `@vigilia/french-review`

Outil de relecture du français face au latin. Guide du relecteur, format d'une série et des relectures : [docs/relecture.md](../../docs/relecture.md).

```bash
npm run relecture -- exemple
```

`--sans-navigateur` écrit l'adresse sans ouvrir la page.

| Fichier | Rôle |
|---|---|
| `src/series.ts` | Lit `textes.json` ; clé et place d'un texte |
| `src/reviews.ts` | Une décision, et ce qu'elle vaut encore |
| `src/review-files.ts` | `relectures.json` et `reprise.json` sur le disque |
| `src/latin.ts` | Latin de la base, brut et préparé pour l'œil |
| `src/desk.ts` | Réunit la série, le latin, la source et les relectures |
| `src/server.ts` | Serveur local et ses refus |
| `src/open-series.ts`, `src/cli.ts` | Choix de la série, ligne de commande |
| `src/contract.ts` | Types échangés entre le serveur et la page |
| `src/page/` | La page. Node retire les types de ses `.ts` à la volée : aucune compilation |
| `example/` | Série d'apprentissage, en phrases inventées, avec sa fiche |

- **Sur le poste seulement** : le serveur écoute `127.0.0.1`, sur un port libre. Il refuse un autre nom de machine et une page d'un autre site.
  La page ne peut rien demander ailleurs (`Content-Security-Policy`).
- **Aucune dépendance nouvelle.**
- **Tests** : `npm test` (sans base, textes de remplissage) ; `npm run test:contenu` ouvre l'exemple avec la base publique. Les gestes de la page
  (`page.ts`) s'essaient à la main ; ses règles (`page-logic.ts`) ont leurs tests.
