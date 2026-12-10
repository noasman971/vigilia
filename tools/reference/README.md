# @vigilia/reference-comparison (`tools/reference`)

Compare les textes de la base de Vigilia à ceux du moteur Perl de Divinum Officium. Compare aussi deux
bases entre elles (non-régression). Node et Perl, en local et dans le job « Contenu » de la CI.
Décision : `docs/decisions/0007-schema-definitif-du-contenu.md`, sections 6 et 7. Résultats :
`docs/fidelite.md`.

## Commandes (à la racine du dépôt)

| Commande | Effet |
|---|---|
| `npm run contenu:comparer` | Compare `content/build/public.sqlite` au moteur Perl, version « Rubrics 1960 - 1960 », au commit épinglé. Rapports dans `.cache/reference/fidelity`. |
| `npm run contenu:comparer -- --base <base> --output <dossier>` | Une autre base (schéma 0 de la phase 0, ou 1), un autre dossier de sortie. |
| `npm run contenu:comparer -- --check` | N'écrit que `summary.json` (`report.md` et `differences.json` du dossier restent ceux de la mesure précédente). Échoue s'il reste un écart non classé, un classement périmé, si un nombre diffère de `expected-counts.json`, ou si la liste des textes non comparés avec la marque « ⟦manquant » (texte et statut) en diffère. C'est l'étape de la CI. |
| `npm run contenu:comparer -- --update-expected-counts` | Réécrit `expected-counts.json` à partir de la mesure de la base publique. Relire le diff avant de le versionner. |
| `npm run contenu:non-regression` | Compare la base publique à `.cache/reference/public-phase-0.sqlite`, texte par texte. Options `--reference`, `--candidate`, `--output`. |
| `npm run test -w @vigilia/reference-comparison` | Tests unitaires : sans Perl, sans base, sans réseau. Aussi lancés par `npm test`. |

Codes de sortie : 0 succès ; 1 échec (avec `--check` : écart non classé ou périmé, nombre ou texte
marqué différent de `expected-counts.json` ; écart inexpliqué pour la non-régression) ; 2 contrôle
impossible (Perl, base, copie de Divinum Officium ou `expected-counts.json` absents ou invalides ;
sortie de Perl sans section ; diagnostic de Perl absent ou différent de sa valeur attendue).

**Référence de la non-régression.** Par défaut, c'est la base de la phase 0. Depuis les corrections de
la phase 1, la commande sans option rend 1. Mesure du 4 décembre 2026 : 249 textes `changed` (66 de la
correction des substitutions, 188 des renvois gardés et des relectures, 5 textes touchés deux fois),
0 `missing`, 0 `added`. Mesure du 10 décembre 2026, après le lot P04 de la phase 2 et sa relecture :
409 `changed` (249, puis 25 et 138, 3 textes touchés deux fois), 0 `missing`, 0 `added` (détail dans
`docs/fidelite.md`). C'est attendu. Pour vérifier un
changement, copier la base **avant** lui (par exemple dans `.cache/reference/`), puis passer
`--reference <copie>`. Ne jamais supprimer `public-phase-0.sqlite` ni `prive-phase-0.sqlite`.

Mesure du 10 décembre 2026 (base publique, empreinte `07b7dc18…`, commit `12159e71` de Divinum
Officium) : 36 036 identiques sur 36 039 comparables, dont 25 sous condition ; 3 écarts classés
`vigilia-bug` ; 466 dépendant du jour ; 11 textes non comparés avec la marque « ⟦manquant » ; 25,4 s,
dont 23,7 s pour Perl (10,5 à 13,7 s le 4 décembre ; dossier dans OneDrive). Ces nombres, et la
liste des 11 textes, sont ceux de `expected-counts.json`. Détail : `docs/fidelite.md`.

Exemples :

```
npm run contenu:comparer -- --base .cache/reference/public-phase-0.sqlite --output .cache/reference/fidelity/phase-0
npm run contenu:non-regression -- --reference .cache/reference/prive-phase-0.sqlite --candidate content/private/prive.sqlite --output .cache/reference/non-regression/prive
```

## Prérequis

- La copie `.cache/divinum-officium` au commit épinglé (`npm run contenu:sources`). Le script Perl
  charge `web/cgi-bin/DivinumOfficium/SetupString.pl`. `web/cgi-bin/horas/` et `web/cgi-bin/missa/`
  sont aussi récupérés (code MIT), pour lire comment Divinum Officium affiche les psaumes et
  l'ordinaire de la messe.
- La base à comparer, construite au même commit. Sinon, code 2.
- Perl 5 : `perl` du PATH (runners Linux de GitHub, Git Bash), ou, sous Windows, celui de Git pour
  Windows (`<Git>\usr\bin\perl.exe`, trouvé par `git --exec-path`). PowerShell n'a pas ce Perl dans
  son PATH : l'outil le trouve seul. Modules du cœur de Perl seulement.

## Fonctionnement

1. `perl/dump-sections.pl` fait résoudre chaque fichier latin des dossiers lus (`includedFolders`) par
   `setupstring`, et écrit une ligne par section. Les fichiers sans en-tête (psaumes, ordinaire)
   donnent leur `__preamble`.
2. `src/reference-dump.ts` lit cette sortie (coupure aux trois premières tabulations). Il refuse une
   sortie sans section, un nombre de sections annoncé autre que celui lu, et un diagnostic de problème
   absent ou différent de sa valeur attendue (`EXPECTED_PERL_PROBLEM_COUNTS` : 0 avertissement de
   Perl, 0 texte qui contient déjà U+001F, `$error` du moteur vide) : code 2.
3. `src/fidelity-comparison.ts` donne un statut à chaque clé `(domaine, fichier, section)`, lignes `la`
   seulement, aux espaces près (`src/normalization.ts`) : `reported-missing-by-reference` (Divinum
   Officium écrit « … is missing! »), `unresolved-by-reference` (il laisse une ligne « @ »), `excluded`,
   `missing-from-vigilia`, `absent-from-reference`, `day-dependent`, `identical`, `different`.
   Périmètres : ordinaire de la messe, prières communes de l'office, psautier, martyrologe, propres et
   communs, appendice. Sans changer les statuts : le sous-compte des « identiques sous condition »
   (clé `identical` dont la seule variante a une condition : Divinum Officium l'a rendue sans jour, où
   la condition était vraie) et la liste des textes non comparés qui portent la marque « ⟦manquant ».
4. `src/raw-preamble-check.ts` compare aussi chaque `__preamble` au fichier brut, lu comme `do_read`.
5. `src/classifications.ts` rapproche les écarts de `classifications.json`.
6. `src/expected-counts.ts` compare les nombres et les textes marqués de la mesure à
   `expected-counts.json`.
7. `src/fidelity-report.ts` écrit les rapports.

## Sorties (jamais versionnées)

- `summary.json` : date, commit, base lue et ses empreintes, version de Perl, chiffres par périmètre et
  au total (avec et sans `__preamble`), écarts par catégorie, liste des textes non comparés avec la
  marque « ⟦manquant » (clés et renvois visés, sans texte), nombres différents de
  `expected-counts.json`.
- `differences.json` : chaque écart avec les deux textes normalisés, le premier caractère différent
  et un extrait ; listes de clés par statut.
- `report.md` : le même, à lire.

Ils contiennent des textes : ils restent dans `.cache/`. La console n'affiche que des chiffres et des
clés.

## Classement des écarts : `classifications.json`

Chaque écart `different` ou `missing-from-vigilia` y reçoit une catégorie : `vigilia-bug`,
`divinum-officium-bug`, `documented-choice` ou `owner-decision`. L'explication est courte, en
français, sans texte liturgique. Les empreintes SHA-256 des deux textes normalisés lient le classement
à l'écart : si un texte change, le classement est périmé et la CI échoue. Les empreintes se lisent
dans `differences.json`.

Un `vigilia-bug` se corrige dans une PR à part, avec la liste des textes changés
(`contenu:non-regression`). Aucune règle de rubrique n'est tranchée ici.

## Nombres attendus : `expected-counts.json`

Versionné, sans texte liturgique. Pour chaque périmètre : le nombre de clés par statut
(`statusCounts`), le nombre de textes de Vigilia (variantes `la`) par statut de leur clé
(`vigiliaTextCounts`), les « identiques sous condition » (`conditionalIdenticalCount`) et les textes
non comparés avec la marque
« ⟦manquant » (`uncomparedMissingMarkerTexts`) : un objet trié, de la clé du texte
(`domaine/fichier [section]`, suivie de ` (condition)` pour une variante) vers son statut. Un objet,
et non une liste, parce que Prettier garde un objet sur plusieurs lignes : le diff montre le texte qui
entre ou qui sort. Schéma zod strict (`src/expected-counts.ts`) : chaque périmètre et chaque statut,
rien d'autre.

Avec `--check`, un nombre qui change rend le code 1, quel que soit le statut ; de même un texte marqué
qui entre, qui sort ou qui change de statut. Deux textes qui échangent leur marque, à nombre égal, ne
passent donc pas. Les statuts `reported-missing-by-reference` et `unresolved-by-reference` sont
donnés quel que soit notre côté : un texte de Vigilia retiré d'une telle clé ne change aucun statut,
seulement `vigiliaTextCounts`, qui fait donc échouer `--check`. Une sortie de Perl
partielle, un dossier oublié ou un nouveau renvoi introuvable ne passent donc plus en silence. Si le
changement est voulu : `npm run contenu:comparer -- --update-expected-counts` (base publique
seulement), puis relire le diff et dire pourquoi dans le commit. Les nombres sont mesurés sous Windows
(Perl 5.38 de Git pour Windows) ; qu'ils soient les mêmes sous `ubuntu-latest` est **supposé**, à
vérifier au premier passage de la CI.

## Licences

Le code de ce dossier est sous MPL-2.0. `perl/dump-sections.pl` charge et appelle le code de Divinum
Officium (MIT), lu dans la copie, sans le recopier. Avis : `THIRD_PARTY_LICENSES.md`.
