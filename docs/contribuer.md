# Contribuer

## Environnement

Développement sous Windows 11, sans Mac. Vérifier la machine (rien n'est installé ni modifié) :

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/setup-windows.ps1
```

| Outil | Requis ? | Version |
|---|---|---|
| Node.js | Oui | 22.13 ou plus (`.nvmrc` : 22.14.0, version de la CI et de la machine de développement) |
| npm | Oui | Livré avec Node (testé : 10.9.2) |
| Git | Oui | Testé : 2.45 |
| Perl | Oui | Celui de Git pour Windows (`<Git>\usr\bin\perl.exe`, testé : 5.38.2), pour `npm run contenu:comparer`, `npm run liturgie:oracle` et `npm run test:oracle`. `tools/reference` le trouve seul, même hors du PATH de PowerShell |
| GitHub CLI (`gh`) | Non | Pour les pull requests |
| JDK 17 ou plus dans `JAVA_HOME` | Non | Pour un build natif Android |
| Android Studio avec un AVD, ou un téléphone autorisé | Oui | Pour ouvrir l'app |
| SDK, émulateur, adb | Non | Détail de l'outillage Android |

Détails du script : `scripts/README.md`.

Sur Mac : [installer-sur-mac.md](installer-sur-mac.md).

## Installation

```powershell
npm install                     # une fois, à la racine : tous les workspaces
npm run contenu                 # copie de Divinum Officium (réseau, une fois), puis content/build/public.sqlite
```

`npm run contenu` enchaîne `contenu:sources` et `contenu:construire`. `npm ci` sert en CI ou pour
repartir du lockfile exact.

Les Bibles et les textes français ne viennent pas avec : aucun n'est dans le dépôt. Sans eux, l'app s'ouvre, garde le même dessin et
prie en latin ; l'onglet Bible montre le psautier (« La bibliothèque », plus bas).

## Commandes

| Commande | Rôle | Réseau ? | Base ? |
|---|---|---|---|
| `npm run typecheck` | Types de tous les workspaces | non | non |
| `npm run lint` | ESLint, zéro avertissement | non | non |
| `npm run format` / `npm run format:check` | Prettier : écrire / vérifier | non | non |
| `npm test` | Tests unitaires (Vitest), sans Perl | non | non |
| `npm run verifier-droits` | Contrôle des droits (base publique comprise si elle existe) | non | facultative |
| `npm run contenu` | Reconstruction en une commande : copie si besoin, puis base publique et rapport | oui, la première fois | la produit |
| `npm run contenu -- --prive` | Le même avec le français : base privée, **jamais diffusée** | oui, la première fois | la produit |
| `npm run contenu:sources` | Copie de Divinum Officium au commit épinglé, dossiers publics | oui, la première fois | non |
| `npm run contenu:sources -- --prive` | Ajoute le français (droits non clarifiés), pour la base privée | oui, la première fois | non |
| `npm run contenu:construire` | Base publique et `public-report.json` ; ne télécharge jamais | non | la produit |
| `npm run contenu:construire -- --prive` | Base privée et `prive-report.json` : **jamais diffusée** | non | la produit |
| `npm run contenu:bibliotheque` | Bibliothèque publique, `content/build/bibliotheque.sqlite`, et livres à lire, `livres.sqlite`, assemblés depuis `content/bibliotheque` et `content/private/bibliotheque` : sources `libre` et `licence_ouverte` seulement ; dit ce qui manque ; ne télécharge jamais | non | non |
| `npm run contenu:bibliotheque -- --prive` | La même, avec toutes les sources, dans `content/private` : **jamais diffusée** | non | non |
| `npm run contenu:eglises` | Relève les horaires de Confessio et les messes traditionnelles d'OpenStreetMap (ODbL 1.0), lentement, dans `content/private/bibliotheque/` ; relancer ensuite `contenu:bibliotheque` ; détail : [eglises.md](eglises.md) | oui | non |
| `npm run contenu:dioceses` | Demande à OpenStreetMap les limites des diocèses de France (ODbL 1.0), écrit la liste des évêques, et dit les différences avec Wikidata ; relancer ensuite `contenu:bibliotheque` ; détail : [dioceses.md](dioceses.md) | oui | non |
| `npm run contenu:livres` | Demande à Wikisource les livres à lire (CC BY-SA 4.0), une requête par livre, dans `content/private/bibliotheque/` ; s'arrête si le texte n'est plus celui qui fut contrôlé ; relancer ensuite `contenu:bibliotheque` ; détail : [livres.md](livres.md) | oui | non |
| `npm run test:contenu` | Tests de la base publique, et du code qui la lit (moteur, app) | non | **oui** |
| `npm run test:ui` | Tests des écrans de l'app (Jest) | non | **oui** |
| `npm run contenu:app` | Copie la base, la bibliothèque et les livres publics dans les actifs de l'app (`apps/mobile/assets/content/contenu.db`, `bibliotheque.db`, `livres.db`, jamais versionnés) ; sans bibliothèque construite, en met une vide ; lancé seul par `start`, `android` et `ios` de l'app | non | **oui** |
| `npm run contenu:app -- --prive` | Le même, avec la bibliothèque **privée** : pour un essai sur son propre téléphone | non | **oui** |
| `npm run contenu:app -- --publique` | Remet la bibliothèque publique à la place de la privée | non | **oui** |
| `npm run contenu:comparer` | Compare la base au moteur Perl de Divinum Officium ; rapports dans `.cache/reference/fidelity` ; `-- --check` en CI (écarts classés, nombres et textes marqués de `tools/reference/expected-counts.json`) ; `-- --update-expected-counts` après un changement voulu | non | **oui** |
| `npm run contenu:non-regression` | Compare deux bases texte par texte (`--reference`, `--candidate`, `--output`) | non | **oui** (deux) |
| `npm run liturgie:oracle` | Oracle du calendrier et de la messe : ce que calcule le moteur Perl de Divinum Officium, jour par jour (2020-2050 par défaut ; `-- --propers --ordinary`, exigés par la comparaison, `--from`, `--to`, `--force`, `--compare-fingerprints <fichier>`) ; sorties dans `.cache/reference/liturgy/oracle/`, jamais versionnées ; détail : [tools/reference/README.md](../tools/reference/README.md) | non | non (copie de Divinum Officium et Perl) |
| `npm run liturgie:comparer` | Compare Vigilia à l'oracle, jour par jour de 2020 à 2050, clé par clé, en deux passes (fidélité, réglages) ; rapports dans `.cache/reference/liturgy/` ; `-- --check` en CI (classements de `tools/reference/liturgy-classifications.json`, nombres et empreintes de `tools/reference/liturgy-expected-counts.json`) ; `-- --update-expected-counts`, `--policy`, `--decision id=option` ; détail : [tools/reference/README.md](../tools/reference/README.md) | non | **oui** (et l'oracle) |
| `npm run liturgie:heures` | Compare chaque heure de l'office que le moteur compose en entier (les huit, de Matines à Complies) à l'oracle des heures, déjà calculé (`liturgie:oracle -- --hours`) ; `-- --office oracle` (office pris dans l'oracle, et non choisi par le moteur), `--from`, `--to`, `--hours-oracle`, `--base`, `--output` | non | **oui** |
| `npm run liturgie:mesurer` | Durée du calcul d'un jour par le moteur, à froid et au chaud, sous Node et `node --jitless` (2020-2050 par défaut ; `-- --from`, `--to`, `--base`, `--output`) ; `-- --hours` : les huit heures de chaque jour ; rapport `.cache/reference/liturgy/performance.json` (`performance-hours.json` pour les heures), sans texte, avec la charge du processeur ; code 0, ou 2 si la mesure est impossible ; un temps ne fait jamais échouer | non | **oui** |
| `npm run test:oracle` | Tests de l'oracle sur quelques dates, et des deux lectures de `Tabulae/Tempora/Generale.txt` face à `load_tempora` (Perl et copie de Divinum Officium exigés) | non | non |
| `npm start -w @vigilia/liturgy-cli -- day <AAAA-MM-JJ> [--explain]` | Jour calculé par le moteur : temps liturgique, temporal, office, classe, couleur, mémoires de Laudes, décisions de rubriques encore ouvertes ce jour-là ; `--json`, `--policy`, `--rubric <id>=<option>`, `--db <chemin>` ; codes de sortie 0 à 3 ; détail : [packages/liturgy-cli/README.md](../packages/liturgy-cli/README.md) | non | **oui** |
| `npm start -w @vigilia/liturgy-cli -- mass <AAAA-MM-JJ>` | Messe du jour : messes, clés de l'Ordo, propres avec leurs sources et leurs textes ; `--mass-number <n>`, `--structure` (sans les textes), et les options de `day` | non | **oui** |
| `npm start -w @vigilia/liturgy-cli -- hour <AAAA-MM-JJ> <heure>` | Heure de l'office (`matins`, `lauds`, `prime`, `terce`, `sext`, `none`, `vespers`, `compline`), ou la même du Petit Office de la Sainte Vierge (`--little-office`) : office choisi, parties avec leurs sources et leurs textes, et ce que le moteur ne compose pas encore ; `--priest`, `--structure`, et les options de `day` | non | **oui** |
| `npm run start -w @vigilia/mobile` | Lance Metro et affiche un QR code pour Expo Go ; détail : [apps/mobile/README.md](../apps/mobile/README.md) | oui (local) | **oui** |
| `npm run start:prive -w @vigilia/mobile` | Le même, avec la bibliothèque privée (toutes les sources) | oui (local) | **oui** |
| `npm run android -w @vigilia/mobile` | Ouvre l'app sur Android (Expo Go) | oui (local) | **oui** |

Pour un seul paquet : `npm run test -w @vigilia/<paquet>`, `npm run typecheck -w @vigilia/<paquet>`,
`npx eslint packages/<paquet>`. `tools/reference` s'appelle `@vigilia/reference-comparison`.

Les options d'un script passent après `--` : `npm run contenu:construire -- --prive`. Sans `--`, npm
les prend pour lui.

**Fin de phase** : `typecheck`, `lint`, `format:check`, `test` et `verifier-droits` passent. Pour une
phase qui touche au contenu, aussi `npm run contenu`, `test:contenu`, `contenu:comparer` et
`contenu:non-regression` (référence : la base d'avant le changement). Pour une phase qui touche au
moteur ou au comparateur, aussi `liturgie:oracle -- --from 2020 --to 2050 --propers --ordinary`, puis
`liturgie:comparer -- --check` ; `liturgie:mesurer` si le calcul d'un jour a changé (poste au repos). Pour une
phase qui touche à l'app, aussi `test:contenu` et `test:ui`, puis des captures sur un appareil
([design-system.md](design-system.md), « Contrôle à chaque PR visible »).

### La bibliothèque

Conception : [architecture.md](architecture.md), « La bibliothèque ». Décision :
[ADR 0016](decisions/0016-le-melange-des-deux-versions.md). Droits : [sources-et-droits.md](sources-et-droits.md). Forme des
fichiers : [modele-de-donnees.md](modele-de-donnees.md), « Fichiers de la bibliothèque ».

```powershell
npm run contenu:bibliotheque   # assemble les textes, et dit ce qui manque
npm run contenu:app            # la copie dans l'app
```

- **Un clone n'a que les textes de `content/bibliotheque/`** : la Bible Glaire, la Chaîne d'or et les méditations du chapelet. Les autres sont dans
  `content/private/bibliotheque/`, que Git ignore, un dossier par source. L'app garde le même dessin, avec les textes de la base publique.
- Ne jamais ajouter de soi-même un texte de la bibliothèque au dépôt, même libre : seule sa fiche y entre
  (`content/sources/<id>.json`). Le propriétaire admet une source, une par une
  ([content/bibliotheque/README.md](../content/bibliotheque/README.md)).
- Une seule construction, deux versions. La publique ne prend que les sources `libre` et `licence_ouverte` ; `-- --prive` les prend
  toutes, pour un essai sur son propre téléphone.
- Une fois la bibliothèque privée dans l'app, `start`, `android` et `ios` s'arrêtent plutôt que de l'effacer : `start:prive` la garde,
  `contenu:app -- --publique` remet la publique.
- `npx expo start`, lancé à la main, ne copie rien : l'app garde les fichiers déjà en place.
- Refaire la bibliothèque ne suffit pas : l'app lit sa copie. Relancer `contenu:app`.
- Un test n'emploie jamais ces textes : une petite bibliothèque, avec des textes de fantaisie (« verset 1 »).

## Git

- Jamais de travail direct sur `main`. Une branche par sujet : `feature/`, `fix/`, `content/` (textes),
  `docs/`, `refactor/`, `test/`, `chore/`.
- Commits petits, au format Conventional Commits, avec le **pourquoi** dans le corps.
  Exemple : `feat(calendar): calcule le transfert de l'Annonciation`.
- Avant chaque commit : format, lint, types et tests concernés passent.
- **Jamais committé** : secrets, bases SQLite, `content/private/` (textes de la bibliothèque compris), `.cache/`, textes ou médias aux droits
  non clarifiés, gros fichiers générés. Un fichier retiré reste dans l'historique : vérifier **avant**.
- Pull request : quoi, pourquoi, comment tester, captures. Merge seulement quand la CI est verte. Le
  propriétaire merge, ou Claude Code, à qui il a délégué le merge le 3 décembre 2026 (voir `CLAUDE.md`).
  `main` est protégée depuis le 23 décembre 2026 : une PR demande l'approbation d'un propriétaire du code
  (`.github/CODEOWNERS`), administrateurs exemptés, et la CI verte (« Qualité », « Contenu », « Liturgie »), sans
  exception.
- Un tag par phase validée, et `CHANGELOG.md` à jour.
- Le dépôt est **public** depuis le 18 décembre 2026. Le propriétaire a décidé le 28 décembre 2026 que le statut du latin y suffit
  (ADR 0006). Aucune base n'y est versionnée ; de la bibliothèque, dix sources seulement, admises une par une
  (`content/bibliotheque`, ADR 0016).

## Code

- TypeScript `strict`, pas de `any`. Types forts plutôt que `string` partout.
- **Identifiants en anglais**, verbe + complément pour les fonctions (`computeEasterDate`), booléens en
  question (`isPaschaltide`). Termes latins gardés quand ils sont précis (`Introitus`).
- Restent en français : les scripts npm imposés par la spécification (`verifier-droits`, `contenu:…`,
  `test:contenu`), l'option `--prive`, les valeurs de statut de droits (`libre`, `licence_ouverte`…),
  la marque `⟦manquant …⟧` des textes, et les messages affichés. Tout le reste est en anglais depuis la
  phase 1 (ADR 0007).
- **Commentaires et `.md` en français**, phrases courtes. TSDoc sur tout ce qui est public. Commenter le
  pourquoi. Chaque règle du calendrier cite sa source.
- Imports relatifs avec l'extension `.ts` ; `import type` pour les types ; ni `enum`, ni `namespace`,
  ni propriétés de paramètre (Node retire les types sans compiler).
- Données extérieures validées à l'entrée (zod).
- Fonctions courtes (moins de 40 lignes visées), pas de nombre magique, pas de duplication.
- Pas de `TODO` dans une fonctionnalité annoncée comme terminée.
- Le moteur (`liturgy-engine`) et la mise en forme (`text-markup`) ne font aucune I/O et ne dépendent ni d'Expo ni de
  React.
- Dans l'app, la logique est à part du dessin : modules purs, testés par Vitest (règles :
  [apps/mobile/README.md](../apps/mobile/README.md), « Organisation de `src/` »).
- Pas d'objet `Date` avec heure dans le moteur : une date liturgique est un jour civil.

### Ajouter un paquet

1. `packages/<nom>/package.json` : `"name": "@vigilia/<nom>"`, `"private": true`, `"type": "module"`,
   `"license": "MPL-2.0"`, `"exports": { ".": "./src/index.ts" }`, scripts `typecheck` (`tsc -p .`) et `test`.
2. `tsconfig.json` : `"extends": "../../tsconfig.base.json"`, `"include": ["src", "test"]`. Ajouter
   `"compilerOptions": { "types": ["node"] }` seulement s'il tourne dans Node.
3. Pas de script `lint` : la racine analyse `packages/*` en une passe.
4. `npm install` à la racine, puis `npm run format` (Prettier met les `package.json` en forme).
5. Un `README.md` : rôle, état, API, exemple, commandes.

### Dépendances

- Vérifier la version réelle (`npm view`) et, pour l'app, la compatibilité Expo
  (`npx expo install`, `npx expo-doctor`).
- Licence compatible : pas de GPL ni d'AGPL ; en cas de doute, demander.
- Limiter le nombre de dépendances.

## Proposer ou relire un texte

**Règle absolue** : ne jamais inventer, compléter, corriger ni « moderniser » un texte liturgique ou
biblique. Un texte absent s'affiche comme absent (latin seul).

### Signaler une erreur dans un texte

1. Noter : domaine (messe ou office), fichier, section, langue, et la référence imprimée qui contredit le texte.
2. Ouvrir une issue. Ne pas corriger le texte dans la base : elle est reconstruite depuis la source.
3. L'écart est classé dans [fidelite.md](fidelite.md) : bug chez nous, bug chez la source, choix documenté.
   Un écart avec le moteur de Divinum Officium se classe dans `tools/reference/classifications.json`.
   Si une correction change un nombre de la comparaison, `-- --check` échoue : relancer
   `npm run contenu:comparer -- --update-expected-counts`, relire le diff de
   `tools/reference/expected-counts.json` et dire pourquoi dans le commit.

### Proposer une nouvelle source

1. Demander l'accord du propriétaire avant tout téléchargement : source, taille, licence.
2. Établir les droits du texte **et** du fichier numérique. Voir [sources-et-droits.md](sources-et-droits.md).
3. Écrire la fiche `content/sources/<id>.json`, au statut `a_clarifier` tant que la preuve manque.
4. Branche `content/<sujet>`, puis `npm run verifier-droits`.

### Traduire ou relire

- Une traduction proposée est faite **depuis le latin**, sans paraphraser une version protégée, et
  marquée `brouillon`.
- Elle n'entre dans l'app qu'après **relecture humaine**, notée avec le relecteur et la date.
- Un texte issu d'OCR n'est jamais publié sans relecture ligne à ligne face au latin.
- Lectures placées par référence : contrôler la numérotation, les coupures, les versets omis et les
  formules d'introduction, puis faire relire.
- Même règle pour l'examen de conscience et tout contenu doctrinal.

**Aujourd'hui** : la relecture de l'analyse des droits se note dans la fiche (champ `review`). La base a
déjà ses colonnes de relecture **par texte** (`texts.reviewer`, `texts.reviewed_on`), vides en phase 1.
Le fichier des relectures et l'outil local de relecture (latin, français, source, accepter ou corriger)
arrivent en phase 7. Les relecteurs sont choisis par le propriétaire.

## Pièges connus

Voir `CLAUDE.md`, section « Pièges rencontrés ».
