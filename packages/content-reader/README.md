# @vigilia/content-reader

Lit la base de contenu, pour Node (CLI, site, outils) et Expo (app). Le reste du code ne parle jamais
SQL directement.

## État

| Phase | Ce qui existe |
|---|---|
| 1 | Types et interface asynchrone `ContentReader` (pour l'interface de l'app), sans implémentation |
| 2 (lot P05) | Lecture **synchrone** pour le moteur : `readCalendarData`, `createTextLookup`, versions en mémoire ; adaptateur `node:sqlite` dans le sous-chemin `@vigilia/content-reader/node` |
| 2 (lot P17) | L'adaptateur Node garde une transaction de lecture de l'ouverture à la fermeture |
| 3 | `checkContentSchema` et `readSchemaVersion`, communs aux deux adaptateurs. Celui d'`expo-sqlite` est dans l'app : `apps/mobile/src/content/open-content.ts` |

L'interface asynchrone `ContentReader` n'a toujours pas d'implémentation : l'app lit de façon synchrone, comme le
moteur.

Contrat : [ADR 0008](../../docs/decisions/0008-moteur-du-calendrier-et-de-la-messe.md), sections 4.2 et
4.3. Les types du contrat (`CalendarData`, `TextLookup`, `FixedCalendarEntry`, `StoredVariant`,
`FileHeaders`, `FileId`) sont dans `@vigilia/content-schema` (`src/engine-data.ts`) ; ce paquet les
réexporte. Le moteur ne dépend pas de ce paquet, ni ce paquet du moteur.

## Lecture synchrone (moteur)

| Export | Rôle |
|---|---|
| `SqlRows` | `all(sql, ...params)` : toutes les lignes d'une requête. Seul point de contact avec SQLite |
| `readCalendarData(rows)` | Instantané `CalendarData` : version, empreinte, fêtes fixes, remplacements du temporal (table exigée dès le schéma 2, sinon `corrupt` ; vide pour une base au schéma 1 qu'un appelant admet), en-têtes de chaque fichier latin des deux domaines, sections de `horas/Psalterium/Comment`. Latin seulement |
| `openCalendarData(rows)` | Le même instantané, pour l'app : les en-têtes d'un fichier se lisent à la demande (`headers.get`, `headers.has`), une fois. `size` et le parcours lisent la base entière |
| `createTextLookup(rows)` | `TextLookup` : `findVariants(domaine, fichier, section, langue)` (par `position`, tableau vide si absente) et `hasFile(domaine, fichier)` (au moins un texte latin du fichier dans ce seul domaine ; ce n'est pas `checklatinfile` de Divinum Officium, qui pour la messe regarde aussi `horas` : voir plus bas). Réponses gardées en mémoire |
| `createMemoryCalendarData(input)`, `createMemoryTextLookup(texts)` | Les mêmes, depuis des textes en mémoire (tests sans base). `MemoryText` : `language` « la », `variantCondition` « », `isDayDependent` faux par défaut. Deux textes de même clé sont refusés |
| `readSchemaVersion(rows)` | `PRAGMA user_version` de la base ouverte |
| `checkContentSchema(rows, version, nom, versionsAdmises?)` | Refuse une base d'une autre version (`wrong-schema-version`), ou sans les tables `metadata`, `texts` et `calendar_entries` (`corrupt`). Par défaut, la version courante seulement |
| `makeHeadersKey(domaine, fichier)` | Clé de `CalendarData.headers` : `${domain}:${file}` |
| `CALENDAR_LANGUAGE`, `COMMENT_FILE`, `MEMORY_CONTENT_FINGERPRINT` | « la », « Psalterium/Comment », empreinte factice des données en mémoire |
| `ContentDatabaseError`, `CONTENT_DATABASE_ERROR_CODES` | Erreur avec un code : `missing`, `wrong-schema-version`, `busy`, `corrupt`. Une valeur d'un autre type que prévu est `corrupt` |

Règles :

- `sections` d'un fichier : seulement celles de `CALENDAR_SECTION_PATTERN` (`Rank`, `Rule`, `Officium`,
  `Name`, `Commemoratio…`), dans l'ordre de la base, variantes comprises ;
- `sectionNames` : toutes les sections latines du fichier, triées, sans doublon. Un nom présent veut
  dire qu'au moins une variante est dans la base, pas que la section existe un jour donné : une section
  dont toutes les variantes ont une condition n'existe, pour Divinum Officium, que si l'une d'elles est
  vraie (57 clés latines de la base publique). L'existence un jour donné se décide sur les variantes
  (`sections`, ou `findVariants` puis les conditions) ;
- `hasFile` est le test élémentaire. `checklatinfile` de Divinum Officium (SetupString.pl,
  l. 961-982) vaut, pour la messe, `hasFile('missa', f) || hasFile('horas', f)`, et seulement
  `hasFile('horas', f)` si le nom contient « C1 » ; dans l'office, `hasFile('horas', f)`. Le moteur le
  compose (lot P09). Le repli de lecture de la messe vers l'office est décidé ailleurs
  (`setupstring_layers`, l. 570-573), selon la langue ;
- un texte n'est jamais réécrit ni complété : conditions et renvois gardés restent tels quels.

## Node : `@vigilia/content-reader/node`

`openContentDatabase(path, { acceptedSchemaVersions })` ouvre la base en **lecture seule**, lit
`PRAGMA user_version` et rend `{ rows, schemaVersion, close }`. Chaque requête n'est préparée qu'une
fois. Erreurs : `missing` (fichier absent), `wrong-schema-version` (version hors de
`acceptedSchemaVersions`, par défaut la version courante), `busy` (un autre programme écrit le fichier,
par exemple une construction : attendre sa fin), `corrupt` (fichier illisible, ou table `metadata`,
`texts` ou `calendar_entries` absente). Au tout début d'une construction, avant que SQLite n'écrive ses
lignes, le fichier n'est pas encore verrouillé et la base est vide : `readCalendarData` la dit alors
`corrupt` (« sans empreinte »).

La base reste dans une **transaction de lecture** jusqu'à `close()` (lot P17). Sans elle, SQLite prend
et rend son verrou de fichier à chaque requête : 0,1 à 0,2 ms par requête mesurés sous Windows, moins
de 0,01 ms avec elle. Un autre programme ne peut donc pas écrire dans le fichier avant la fermeture :
sans gêne, une base de contenu n'est jamais modifiée, mais reconstruite. Fermer la base avant de la
reconstruire.

L'app n'importe jamais ce sous-chemin. ESLint refuse les modules de Node partout ailleurs dans `src`.

## App : `expo-sqlite`

L'adaptateur vit dans l'app, pour que ce paquet ne dépende pas d'Expo. `expo-sqlite` n'ouvre pas en lecture seule :
`query_only` refuse toute écriture. La transaction reste ouverte jusqu'à la fermeture, comme dans Node (gain sur un
téléphone : **supposé**, pas mesuré). L'essentiel, tiré de `apps/mobile/src/content/open-content.ts` :

```ts
connection.execSync('PRAGMA query_only = 1; BEGIN');
const rows = createStatementRows(connection); // SqlRows : chaque requête préparée une fois
checkContentSchema(rows, readSchemaVersion(rows), name);
const data = openCalendarData(rows); // en-têtes lus à la demande : la première image n'attend pas toute la base
const texts = createTextLookup(rows);
```

## Exemple

```ts
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';

const database = openContentDatabase('content/build/public.sqlite');
try {
  const calendar = readCalendarData(database.rows);
  const texts = createTextLookup(database.rows);
  const feasts = calendar.fixedEntries.get('10-07') ?? [];
  const introit = texts.findVariants('missa', 'Sancti/10-07', 'Introitus', 'la');
  console.log(feasts.length, introit.length);
} finally {
  database.close();
}
```

## Interface asynchrone (sans implémentation)

`ContentReader`, écrite en phase 1 pour l'app : `readMetadata()`, `findTexts(key)` (variantes par `position`, tableau vide si
absent : l'app affiche « absent », sans remplacer le texte), `readTextProvenance(key)`,
`listFixedCalendarEntries(monthDay)`. Types : `TextKey`, `TextVariantKey` (clé stable, celle que
gardent les notes et signets, jamais `texts.id`), `StoredText`, `ContentDatabaseMetadata`,
`TextProvenance`, `LanguageCode`. Noms alignés sur le schéma de `@vigilia/content-schema` (ADR 0007) :
`snake_case` devient `camelCase`, `is_day_dependent` un booléen, `authors` et `languages` des tableaux.
`01-00` n'est pas une date : c'est la clé d'une fête sans date fixe (« Sanctissimi Nominis Iesu »).

## Tests et configurations TypeScript

| Dossier | Ce qu'il teste | tsconfig | Commande |
|---|---|---|---|
| `test/` | Données en mémoire, lecture des colonnes, base incohérente simulée (empreinte absente, domaine inconnu : `corrupt`). Sans Node | `tsconfig.json` | `npm test` |
| `test/node/` | Adaptateur `node:sqlite`, instantané et textes sur une petite base écrite dans un dossier temporaire (textes de remplissage) | `tsconfig.node.json` | `npm test` |
| `test-content/` | Base publique : 336 fêtes ; en-têtes de tous les fichiers comparés à des requêtes directes, fichier par fichier (sections et variantes dans leur ordre, condition, texte et drapeau ; noms triés, sans doublon) ; `findVariants` sur quatre fichiers, dont trois à variantes sous condition ; durée de `readCalendarData` (affichée grâce à `--silent=false`, jamais un échec) | `tsconfig.node.json` | `npm run test:contenu` |

## Commandes

```
npm run typecheck -w @vigilia/content-reader      # les deux tsconfig
npm run test -w @vigilia/content-reader
npm run test:contenu -w @vigilia/content-reader   # exige content/build/public.sqlite
```
