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
| Perl | Oui | Celui de Git pour Windows (`<Git>\usr\bin\perl.exe`), pour la comparaison avec Divinum Officium |
| GitHub CLI (`gh`) | Non | Pour les pull requests |
| JDK 17 ou plus dans `JAVA_HOME` | Non | Pour un build natif Android |
| Android Studio avec un AVD, ou un téléphone autorisé | Oui | Pour ouvrir l'app (critère de fin de la phase 0) |
| SDK, émulateur, adb | Non | Détail de l'outillage Android |

Détails du script : `scripts/README.md`.

## Installation

```powershell
npm install                     # une fois, à la racine : tous les workspaces
npm run contenu:sources         # copie de Divinum Officium dans .cache/, sans le français (réseau, une fois)
npm run contenu:construire      # content/build/public.sqlite
```

`npm ci` sert en CI ou pour repartir du lockfile exact.

## Commandes

| Commande | Rôle | Réseau ? | Base ? |
|---|---|---|---|
| `npm run typecheck` | Types de tous les workspaces | non | non |
| `npm run lint` | ESLint, zéro avertissement | non | non |
| `npm run format` / `npm run format:check` | Prettier : écrire / vérifier | non | non |
| `npm test` | Tests unitaires (Vitest) | non | non |
| `npm run verifier-droits` | Contrôle des droits | non | facultative |
| `npm run contenu:sources` | Copie de Divinum Officium au commit épinglé, dossiers publics | oui, la première fois | non |
| `npm run contenu:sources -- --prive` | Ajoute le français (droits non clarifiés), pour la base privée | oui, la première fois | non |
| `npm run contenu:construire` | Base publique | non | la produit |
| `npm run contenu:construire -- --prive` | Base privée, avec le français : **jamais diffusée** | non | la produit |
| `npm run test:contenu` | Tests de la base publique | non | **oui** |
| `npm run android -w @vigilia/mobile` | Ouvre l'app sur Android (Expo Go) | oui (local) | non |

Pour un seul paquet : `npm run test -w @vigilia/<paquet>`, `npm run typecheck -w @vigilia/<paquet>`,
`npx eslint packages/<paquet>`.

**Fin de phase** : `typecheck`, `lint`, `format:check`, `test` et `verifier-droits` passent.

## Git

- Jamais de travail direct sur `main`. Une branche par sujet : `feature/`, `fix/`, `content/` (textes),
  `docs/`, `refactor/`, `test/`, `chore/`.
- Commits petits, au format Conventional Commits, avec le **pourquoi** dans le corps.
  Exemple : `feat(calendar): calcule le transfert de l'Annonciation`.
- Avant chaque commit : format, lint, types et tests concernés passent.
- **Jamais committé** : secrets, bases SQLite, `content/private/`, `.cache/`, textes ou médias aux droits
  non clarifiés, gros fichiers générés. Un fichier retiré reste dans l'historique : vérifier **avant**.
- Pull request : quoi, pourquoi, comment tester, captures. CI verte. Le propriétaire merge.
- Un tag par phase validée, et `CHANGELOG.md` à jour.
- Le dépôt reste **privé** jusqu'à la validation des droits du contenu.

## Code

- TypeScript `strict`, pas de `any`. Types forts plutôt que `string` partout.
- **Identifiants en anglais**, verbe + complément pour les fonctions (`computeEasterDate`), booléens en
  question (`isPaschaltide`). Termes latins gardés quand ils sont précis (`Introitus`).
- Le code repris du prototype garde ses noms français jusqu'au renommage de la phase 1.
- **Commentaires et `.md` en français**, phrases courtes. TSDoc sur tout ce qui est public. Commenter le
  pourquoi. Chaque règle du calendrier cite sa source.
- Imports relatifs avec l'extension `.ts` ; `import type` pour les types ; ni `enum`, ni `namespace`,
  ni propriétés de paramètre (Node retire les types sans compiler).
- Données extérieures validées à l'entrée (zod).
- Fonctions courtes (moins de 40 lignes visées), pas de nombre magique, pas de duplication.
- Pas de `TODO` dans une fonctionnalité annoncée comme terminée.
- Le moteur (`liturgy-engine`) ne fait aucune I/O et ne dépend ni d'Expo ni de React.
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

**Aujourd'hui** : la relecture se note au niveau de la source (champ `relecture` de la fiche). La relecture
texte par texte et l'outil local de relecture (latin, français, source, accepter ou corriger) arrivent en
phases 1 et 7. Les relecteurs sont choisis par le propriétaire.

## Pièges connus

Voir `CLAUDE.md`, section « Pièges rencontrés ».
