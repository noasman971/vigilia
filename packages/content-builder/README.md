# @vigilia/content-builder

Construit la base de contenu à partir de Divinum Officium et contrôle les droits. Node seulement.

## Commandes (à la racine du dépôt)

| Commande | Effet |
|---|---|
| `npm run contenu:sources` | Récupère les dossiers publics de Divinum Officium dans `.cache/divinum-officium`, au commit épinglé. Ne fait rien si la copie est déjà prête. |
| `npm run contenu:sources -- --prive` | Ajoute le français (droits non clarifiés), pour la base privée. Jamais en CI. |
| `npm run contenu:construire` | Produit `content/build/public.sqlite` : publiable. |
| `npm run contenu:construire -- --prive` | Produit `content/private/prive.sqlite` : avec le français aux droits non clarifiés. Exige `contenu:sources -- --prive`. **Jamais diffusée ni versionnée.** |
| `npm run test:contenu` | Teste la base publique. Échoue si elle n'est pas construite. |
| `npm run verifier-droits` | Contrôle les fiches, les actifs, les fichiers versionnables, la base publique et les licences des dépendances. |
| `npm test` | Tests unitaires : sans base ni réseau. |

`.cache/`, `content/build/` et `content/private/` sont ignorés par Git.

## Divinum Officium épinglé : `divinum-officium.json`

- `repositoryUrl` : dépôt cloné.
- `commit` : commit épinglé. Pour le changer : modifier ce champ, supprimer `.cache/divinum-officium`,
  relancer `npm run contenu:sources`, puis reconstruire et comparer les chiffres.
- `publicSparseCheckoutPaths` : motifs sparse-checkout « no-cone » toujours récupérés. Ce sont les
  dossiers latins de la messe et de l'office, `horas/Help` (crédits), `Tabulae`, le moteur Perl
  (`cgi-bin/DivinumOfficium`), `LICENSE` et `README.md`.
- `privateSparseCheckoutPaths` : le français de la messe et de l'office, récupéré seulement avec
  `-- --prive`.

Téléchargement, dans un dossier absent : `git init`, `git sparse-checkout set --no-cone <dossiers>`,
`git fetch --depth=1 --filter=blob:none origin <commit>`, puis `git checkout --detach <commit>`.
Seuls les arbres du commit épinglé et les fichiers des dossiers retenus sont téléchargés : ni
l'historique, ni les autres langues. Avec `-- --prive` sur une copie publique prête, le script lance
`git sparse-checkout add` pour le français. Chaque échec de Git est expliqué en français.

Le script s'arrête et dit quoi faire, sans rien supprimer, si la copie est à un autre commit, s'il y
manque un dossier public, ou si `git status` y voit un fichier modifié, supprimé ou ajouté.

**Piège : téléchargements implicites.** La copie garde GitHub comme « promisor remote ». Une commande
Git qui lit un fichier absent de la copie (`git ls-files --eol`, `git show`, `git log -p`…) le
télécharge sans prévenir. Le code passe `GIT_NO_LAZY_FETCH=1` à ses lectures ; à la main, toujours
`git --no-lazy-fetch …` dans `.cache/divinum-officium`.

## Construction

`src/import.ts` vient de `socle-liturgique/src/import.ts`, et `src/textes.ts` de
`socle-liturgique/src/textes.ts`. Leur comportement est inchangé. Seuls les imports, les chemins
et la lecture des sources ont changé.

- Les sources viennent des fiches `content/sources/*.json`, validées par `@vigilia/content-schema`.
  Une fiche invalide arrête la construction.
- Base publique : seules les sources au statut `libre` ou `licence_ouverte` y entrent.
- La construction refuse une copie absente, à un autre commit, modifiée, ou sans les dossiers
  nécessaires (le français pour `--prive`).
- Limite : la langue d'un texte vient de son dossier (`Latin` donne `la`). Les dossiers latins
  contiennent aussi de l'anglais et l'ordinaire de 1970 : voir `docs/modele-de-donnees.md`.

Chiffres au commit `12159e71` : 36 982 textes latins (dont 205 dépendant du jour), 19 891 textes
français dans la base privée, 280 jours au calendrier, 0 substitution refusée.

## Contrôle des droits : `src/verifier-droits.ts`

Échoue (code 1, problèmes listés en français) si :

- une fiche de `content/sources/*.json` est invalide, incomplète, ou si son `id` diffère du nom du fichier ;
- `content/sources/actifs.json` manque, est invalide, ou déclare un fichier absent ;
- un actif déclaré a un statut non publiable, ou son SHA-256 ne correspond plus au fichier ;
- un fichier suivi ou ajoutable par Git (`git ls-files --cached --others --exclude-standard`) :
  - se trouve sous `content/private/`, `content/build/` ou `.cache/` ;
  - est une base : par son nom (`.sqlite`, `.sqlite3`, `.db`, `.db3`, `.s3db`, `.sl3` et leurs fichiers
    annexes) ou par son en-tête (`SQLite format 3`) ;
  - se trouve sous `content/` sans être une fiche `content/sources/*.json` ou un `README.md` ;
  - est un média (`DECLARED_MEDIA_EXTENSIONS` de `@vigilia/content-schema` : polices, images, audio,
    vidéo, partitions, documents) ou un fichier binaire (octet nul dans les 8 000 premiers octets),
    absent de `actifs.json` ;
- `content/build/public.sqlite` existe et contient un texte d'une source non publiable (selon sa
  fiche ou selon la base), sans fiche, ou dans une autre langue que le latin ;
- `package-lock.json` existe et un paquet n'a pas de licence, a une licence illisible, ou n'est sous
  GPL, AGPL ou LGPL sans autre option (`src/dependency-licenses.ts`).

Code 2 : le contrôle n'a pas pu se faire (Git absent, dossier hors d'un dépôt).

## API

`src/index.ts` expose les briques des scripts : `verifyRights`, `readTextSourceFiles`,
`loadTextSources`, `ensureDivinumOfficiumCache`, `inspectDivinumOfficiumCache`, `selectSparseCheckoutPaths`,
`resolveContentPaths`, `checkDependencyLicenses`, `isAcceptedLicenseExpression`, `Corpus` et `analyser`
(lecture des fichiers de Divinum Officium).

```ts
import { verifyRights } from '@vigilia/content-builder';

const { problems } = verifyRights('/chemin/du/depot');
```

## Tests

- `test/` (`npm test`) : contrôles de droits, licences des dépendances et copie de Divinum Officium,
  sur des dépôts Git jetables créés dans le dossier temporaire du système. Le téléchargement y est
  testé depuis un dépôt local (`file://`), sans réseau : copie publique, ajout du français, copie
  modifiée. Le téléchargement réel depuis GitHub n'est testé que par le job « Contenu » de la CI.
- `test-contenu/` (`npm run test:contenu`) : base publique construite.
