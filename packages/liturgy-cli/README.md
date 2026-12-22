# @vigilia/liturgy-cli

Teste le moteur liturgique sans interface : jour, messe, puis office.

## État

Phase 2, après les lots P13 à P15 : la commande affiche son aide. Les commandes `day` et `mass`
répondent qu'elles arrivent plus tard dans la phase 2 (code de sortie 1 ; lot P16).

Le paquet porte aussi, depuis le lot P09, les tests du moteur qui ont besoin de la base
(`test-content/`). Le moteur (`@vigilia/liturgy-engine`) ne dépend pas du lecteur de la base, même en
test : ces tests vivent donc ici, où les deux se rencontrent (ADR 0008, section 3.4).

## Dépendances

| Paquet | Pourquoi |
|---|---|
| `@vigilia/liturgy-engine` | Le moteur que la ligne de commande fait tourner. |
| `@vigilia/content-reader` | Lecture de la base (`readCalendarData` ; `openContentDatabase` par `./node`), pour les tests avec base et, plus tard, pour les commandes. |

## Commandes prévues

| Commande | Phase | Rôle |
|---|---|---|
| `liturgy-cli day 2026-10-07 [--explain]` | 2 | Temps, fête, classe, couleur, commémoraisons ; `--explain` dit pourquoi une fête l'emporte |
| `liturgy-cli mass 2026-10-07` | 2 | Propre complet de la messe du jour, en latin |
| `liturgy-cli help` | 0 | Aide |

Codes de sortie : 0 succès, 1 commande pas encore disponible, 2 erreur d'usage.

## Lancer

```
npm start -w @vigilia/liturgy-cli -- --help
npm start -w @vigilia/liturgy-cli -- day 2026-10-07
npx liturgy-cli --help
```

`npx liturgy-cli` marche après `npm install`, qui crée le lien vers `src/cli.ts`. Ce fichier commence
par `#!/usr/bin/env -S node --experimental-strip-types …` : Node 22.14 exécute le TypeScript en
retirant les types. Sous Windows, npm lit cette ligne pour créer `liturgy-cli.cmd`.

## API

| Export | Rôle |
|---|---|
| `runCommandLine(args)` | Interprète les arguments, sans rien écrire. Rend `{ exitCode, stdout, stderr }`. |
| `renderHelp()` | Texte de l'aide. |
| `CLI_NAME`, `EXIT_CODES` | Nom de la commande, codes de sortie. |

```ts
import { runCommandLine } from '@vigilia/liturgy-cli';

runCommandLine(['mass', '2026-10-07']).exitCode; // 1 jusqu'à la phase 2
```

## Commandes de développement

```
npm run typecheck -w @vigilia/liturgy-cli
npm run test -w @vigilia/liturgy-cli
npm run test:contenu -w @vigilia/liturgy-cli
```

`test` (`test/`) n'exige ni la base, ni le réseau, ni Perl. `test:contenu` (`test-content/`) exige la
base publique `content/build/public.sqlite` (`npm run contenu:construire` à la racine) :

- fichiers nommés par le code de Divinum Officium présents dans la base, clé des en-têtes
  (`special-files.test.ts`, lot P09) ;
- jours où le moteur consulte les points de décision du calendrier, de l'occurrence, de la préséance
  et de la classe, égaux à `appliesOn` du registre, et paramètres de chaque modèle de phrase
  (`decision-days.test.ts`, lots P09 et P10) ;
- invariant du tableau des préséances n. 91 et tableau d'occurrence de l'OCC transcrit
  (`precedence-invariant.test.ts`, `occurrence-table.test.ts`, lot P10) ;
- jours des décisions des commémoraisons (`commemoration-days.test.ts`, lot P11) ;
- plan de la messe : jours des points de décision de la messe, paramètres des phrases, exemples du
  registre (couronnement, Credo, rangs de la messe le 9 mars 2049) (`mass-plan.test.ts`, lot P12) ;
- propres composés : chaque messe de 2026 sous les deux politiques, sans exception ni marque
  « manquant » ; jours de `nonRubrica1960Condition` et de `secretPostcommunionCommemorations` ;
  les quatre 10 mai de DO hors de 2020-2050 (`compose-mass.test.ts`, lot P13) ;
- jours des décisions de la couleur, office et messe, égaux à `appliesOn`, et paramètres des étapes
  `color.*` (`color-days.test.ts`, lot P14) ;
- exemples des décisions de rubriques : 34 exemples de 33 entrées de la phase 2 à deux options ou
  plus (désaccords, affichages, entrées latentes), une fois par option, valeurs de `do` lues dans
  l'oracle (sauf `massNumbersShown` et `coronationOnMissionSunday`) ; `lordsFeastsList`, jamais
  consultée en 2020-2050, par un parcours à part (`rubric-decisions.test.ts`, lot P15).

`npm run test:contenu` à la racine le lance avec les autres paquets. `typecheck` couvre
`src`, `test` et `test-content`.
