# Modèle de données

État : phase 0. Le schéma est celui du prototype, repris tel quel. Le schéma définitif arrive en
phase 1 (noms anglais, champs complets des fiches).

Source de vérité : `CONTENT_DATABASE_SCHEMA_SQL` dans
`packages/content-schema/src/database-schema.ts`. Ce document le décrit ; en cas d'écart, le code fait foi.

## Les deux bases de contenu

| Base | Chemin | Commande | Contenu | Git |
|---|---|---|---|---|
| Publique | `content/build/public.sqlite` | `npm run contenu:construire` | Latin des sources publiables | Ignorée |
| Privée | `content/private/prive.sqlite` | `npm run contenu:construire -- --prive` | Latin et français, toutes sources | Ignorée, **jamais diffusée** |

Les deux ont le même schéma. Elles sont reconstruites de zéro à chaque commande.
Aucune base n'est versionnée : `.gitignore`, `verifier-droits` et la CI le contrôlent.

## Schéma SQL

```sql
CREATE TABLE sources(id TEXT PRIMARY KEY, nom TEXT NOT NULL, statut TEXT NOT NULL, note TEXT NOT NULL);
CREATE TABLE textes(id INTEGER PRIMARY KEY, domaine TEXT NOT NULL, fichier TEXT NOT NULL, section TEXT NOT NULL,
  condition TEXT NOT NULL, ordre INTEGER NOT NULL, langue TEXT NOT NULL, dynamique INTEGER NOT NULL,
  contenu TEXT NOT NULL, source_id TEXT NOT NULL REFERENCES sources(id));
CREATE INDEX textes_cle ON textes(domaine, fichier, section, langue);
CREATE TABLE calendrier(jour TEXT NOT NULL, ordre INTEGER NOT NULL, fichier TEXT NOT NULL,
  titre TEXT NOT NULL, rang TEXT NOT NULL, PRIMARY KEY(jour, ordre));
```

L'import active `PRAGMA foreign_keys=ON`, écrit tout dans une transaction, puis lance `VACUUM`.

### `sources`

Une ligne par fiche de `content/sources/` retenue pour cette base.

| Colonne | Contenu |
|---|---|
| `id` | Identifiant de la fiche (ex. `do-latin`) |
| `nom` | Nom lisible |
| `statut` | Statut de droits. Base publique : `libre` ou `licence_ouverte` seulement |
| `note` | Champ `note` de la fiche |

Les autres champs des fiches (auteurs, édition, lien, licence, preuve, relecture) ne sont pas encore
copiés dans la base. **À venir** en phase 1.

### `textes`

Une ligne par section de fichier de Divinum Officium, après résolution.

| Colonne | Contenu |
|---|---|
| `id` | Numéro de ligne (voir « Limites ») |
| `domaine` | `missa` (messe) ou `horas` (office) |
| `fichier` | Chemin relatif au dossier de la langue, sans `.txt` (ex. `Sancti/10-07`) |
| `section` | Nom de la section (ex. `Introitus`) ; `texte` pour un fichier sans section (psaumes, martyrologe) |
| `condition` | Condition de Divinum Officium qui choisit cette variante selon le jour ; vide si aucune |
| `ordre` | Position de la section dans le fichier |
| `langue` | `la` ou `fr`, d'après le **dossier** lu (`Latin`, `Francais`), pas d'après le texte (voir « Limites ») |
| `dynamique` | `1` si le texte contient des conditions à évaluer selon le jour, sinon `0` |
| `contenu` | Texte résolu : héritages et renvois remplacés, conditions de 1960 appliquées |
| `source_id` | Fiche de la source (`sources.id`) |

Dossiers lus :

| Domaine | Dossiers |
|---|---|
| `missa` | `Commune`, `Sancti`, `Tempora`, `Ordo` |
| `horas` | `Commune`, `Sancti`, `Tempora`, `Psalterium`, `Martyrologium`, `Appendix` |

**Variantes** : plusieurs lignes peuvent partager `(domaine, fichier, section, langue)`. Elles diffèrent
par `condition`. Dans la base publique : 34 clés ont plusieurs variantes, 106 lignes ont une condition
(mesuré le 3 décembre 2026).

**Renvoi introuvable** : le texte garde la marque `⟦manquant Fichier:Section⟧`, sans rien inventer.
20 textes latins la contiennent ; aucun ne fait partie d'une fête du calendrier (test `test:contenu`).

### `calendrier`

Les fêtes fixes du calendrier de 1960, jour par jour. Pas de temps liturgique, pas de transfert.

| Colonne | Contenu |
|---|---|
| `jour` | Jour au format `MM-JJ` |
| `ordre` | 0 pour la fête principale, puis les suivantes |
| `fichier` | Propre à lire (ex. `Sancti/10-07`) |
| `titre` | Titre latin (ex. `Festum Beatae Mariae Virginis a Rosario`) |
| `rang` | Valeur brute de Divinum Officium (ex. `6`), pas encore traduite en classe de 1960 |

Construction : `Tabulae/Kalendaria/1570.txt`, puis 1888, 1906, 1939, 1954, 1955 et 1960. Chaque
fichier ne note que ses changements par rapport au précédent ; `XXXXX` retire une fête.

## Chiffres au commit épinglé `12159e71`

| Base | Textes | Dépendant du jour | Renvois manquants | Substitutions refusées | Jours au calendrier |
|---|---|---|---|---|---|
| Publique (latin) | 36 982 | 205 | 21 | 0 | 280 (336 lignes) |
| Privée, latin | 36 982 | 205 | 21 | 0 | 280 |
| Privée, français | 19 891 | 42 | 28 | 0 | — |

Base publique par domaine : 28 540 textes de l'office, 8 442 de la messe.

## Recherche plein texte

La base ne contient pas d'index FTS5 : `node:sqlite` de Node 22.14 n'a pas le module FTS5
(vérifié : « no such module: fts5 », SQLite 3.47.2). L'app créera l'index au premier lancement
(phase 3), sans accents.

## Fiches de sources et manifeste des actifs

Fichiers JSON versionnés dans `content/sources/`, validés par zod (`@vigilia/content-schema`).

- `<id>.json` : fiche d'une source de textes. Champs : `id`, `nom`, `auteurs`, `edition`, `lien`,
  `licence`, `statut`, `preuve`, `note`, et `relecture` facultatif (`relecteur`, `date`).
  Un champ inconnu est refusé. `id` égale le nom du fichier.
- `actifs.json` : un objet `{ "actifs": [...] }`, chaque actif avec `chemin`, `origine`, `licence`, `preuve`.

Détail des champs : `packages/content-schema/README.md`. Fiches actuelles :
[sources-et-droits.md](sources-et-droits.md).

## Limites connues

- Les `id` de `textes` suivent l'ordre de lecture des dossiers. Ils pourraient différer entre Windows et
  Linux ; les chiffres, eux, ne changent pas. **Supposé, non testé.** Ne pas s'en servir comme clé stable.
- Le schéma garde des noms français. Le renommage est prévu en phase 1.
- **`langue` vient du dossier, pas du texte.** Vérifié le 3 décembre 2026 dans la base publique :
  des textes étiquetés `la` et `do-latin` ne sont pas du latin de 1962. Ce sont 42 sections `Comment`
  (notes en anglais de Divinum Officium), des leçons en anglais (ex. `horas/Sancti/04-23`, `Lectio94`),
  et l'ordinaire de la messe de 1970 (`missa/Ordo/OrdoN`) ainsi qu'une variante postérieure à 1962
  (`missa/Ordo/Ordo67`), lus dans le dossier `Ordo`. `verifier-droits` ne contrôle que la colonne
  `langue` et ne les voit donc pas. Correction proposée en phase 1, à valider par le propriétaire : voir
  [l'ADR 0006](decisions/0006-divinum-officium-reference-latine.md), « Contenu à trier ».

## Migrations

- **Base de contenu** : pas de migration. Elle est remplacée entière à chaque version de l'app,
  vérifiée par empreinte (phase 3). **À venir.**
- **Données de l'utilisateur** : seconde base SQLite, jamais mêlée au contenu, avec migrations testées
  depuis chaque version publiée. **À venir** (phase 3 et suivantes). Aucune n'existe aujourd'hui.
