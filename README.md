# Vigilia

Application de prière selon les livres liturgiques de 1962 : messe, office divin, calendrier, dévotions.
Android et iOS avec le même code, plus un petit site web. « Vigilia » est un nom provisoire.

## Principes

- **Gratuite** : rien de verrouillé, aucun achat, aucune publicité. Financée par des dons à une association.
- **Hors ligne** : tout ce qui sert à prier marche sans réseau.
- **Sans compte** : aucun backend, aucune télémétrie, aucun traceur. Ce que vous y mettez reste sur le téléphone, sauf si vous
  l'exportez. L'app n'appelle qu'un site, celui des horaires de confession, sans rien lui dire de vous
  ([docs/vie-privee.md](docs/vie-privee.md)).
- **Exacte** : le latin de 1962 est la référence, le calendrier suit les rubriques de 1960, chaque texte
  affiche sa source.
- **Droits respectés** : aucun texte, audio, image ou partition sans droits clairs, et c'est vérifié
  automatiquement.

## État

**L'app se lit et se prie en latin ; elle n'est pas publiée** (28 décembre 2026). Terminées : phase 0, fondations (tag
`phase-0`) ; phase 1, contenu latin et droits (tag `phase-1`) ; phase 2, moteur du calendrier et messe en ligne de commande
(tag `phase-2`) ; phase 3, l'app (tag `phase-3`). En cours : phases 4, 5 et 6.

- **L'app** (Android, dans Expo Go ; iOS pas testé) : la messe et les huit heures de l'office en latin, le calendrier, la
  recherche, les prières, le chapelet, les neuvaines, la Bible, un cahier et un rappel de confession, les réglages et une
  sauvegarde. Hors ligne : les textes sont livrés avec elle. Cinq onglets : Accueil, Bible, Découvrir, Messe, Moi. Pas encore :
  les rappels des prières (phase 6), le français de l'office (phase 7), le verrou du carnet (phase 8). Voir
  [apps/mobile](apps/mobile/README.md) et l'[ADR 0016](docs/decisions/0016-le-melange-des-deux-versions.md).
- **Les Bibles et les textes français** viennent d'une seconde base, la bibliothèque : chapelet, lectio divina, examen de
  conscience, vies de saints, livres, églises. **Dix sources sont dans ce dépôt**, `content/bibliotheque` : les Bibles
  Fillion, Crampon (1894) et Glaire, la Chaîne d'or, en deux parts, les méditations du chapelet, les explications de la messe par Dom
  Guéranger, et le français de la messe, de trois livres de 1882, 1905 et 1913 (ADR 0016). L'app construite d'un clone garde le même dessin ; ce qui n'a pas de texte
  prend celui de la base publique, en latin, ou ne se montre pas. La bibliothèque publique ne
  prend que les sources aux droits clairs : aujourd'hui ces dix-là et les listes d'églises. Les autres
  attendent leurs droits. Voir [docs/sources-et-droits.md](docs/sources-et-droits.md),
  l'[ADR 0011](docs/decisions/0011-choix-de-la-bible-francaise.md) et
  l'[ADR 0012](docs/decisions/0012-devotions-et-rappels.md).
- La base latine se reconstruit en une commande (`npm run contenu`) : 36 667 textes, 336 fêtes fixes
  de 1960 (279 jours, plus une fête sans date fixe), et les 25 remplacements du temporal de 1960.
  Schéma version 2 (ADR 0008), chaque texte avec sa source.
- Le contenu qui n'est pas du latin de 1962 (notes en anglais, ordinaire de la messe de 1970, autres
  rites) est écarté par des règles nommées, et un contrôle de langue le surveille.
- Fidélité à Divinum Officium mesurée en une commande : 36 042 sections identiques sur 36 045
  comparables, 3 écarts classés. Les 466 sections qui dépendent du jour n'entrent pas dans cette
  mesure ; celles que lisent les propres de la messe sont comparées jour par jour (ligne suivante).
  Voir [docs/fidelite.md](docs/fidelite.md).
- Oracle du calendrier et de la messe (`npm run liturgie:oracle`) : le moteur Perl de Divinum Officium,
  jour par jour, de 2020 à 2050 (11 323 jours, 11 592 messes), et l'outil qui y compare Vigilia
  (`npm run liturgie:comparer`).
- Moteur du calendrier et de la messe (`@vigilia/liturgy-engine`) : dates, transferts, temporal
  et sanctoral, occurrence et préséance, classe, commémoraisons de Laudes et de la messe, Gloria,
  Credo, préface, canon, renvoi ; composition des propres (dix sections, lot P13), et parties
  ajoutées avant et après la messe (Chandeleur, Cendres, Semaine sainte) ; couleur de
  l'office et de chaque messe (lot P14). Face à Divinum Officium sur 2020-2050 : 0 écart non classé
  sur les 42 clés comparées, l'ordinaire de la messe compris (3 écarts `missa.color` classés
  `divinum-officium-bug` : coquille du titre du 3 février 2020, 2025 et 2031) ; les écarts des réglages
  viennent tous d'une décision du registre. Le moteur rend aussi le temps liturgique d'un jour (Avent, Carême…), d'après le Code des rubriques, n. 71-77 (phase 4).
  Conception : ADR 0008 ; questions de rubriques, toutes encore à valider :
  [docs/decisions-rubriques.md](docs/decisions-rubriques.md), avec le dossier de validation, point
  par point, et l'impact mesuré de chaque option (lot P15) :
  [docs/validation-des-rubriques.md](docs/validation-des-rubriques.md).
- Ligne de commande (`@vigilia/liturgy-cli`, lot P16) : `day <AAAA-MM-JJ> [--explain]` et
  `mass <AAAA-MM-JJ>`, avec les décisions de rubriques encore ouvertes que le jour consulte. Depuis la phase 5,
  `hour <AAAA-MM-JJ> <heure>` : une heure de l'office, entière, avec ses sources.
- Performance (`npm run liturgie:mesurer`, lot P17) : un jour (office, plan et propres de la messe)
  prend environ 0,5 ms de médiane sur le poste de développement, environ 2,5 ms sans compilation à la
  volée. Sur un téléphone : pas encore mesuré. Voir [docs/calendrier.md](docs/calendrier.md),
  « Performance ».
- Reste au propriétaire : répondre, point par point, aux questions de rubriques du dossier de
  validation. Rien ne bloque la suite : la plupart des réponses changent un réglage ; quelques-unes
  demanderaient une option nouvelle, à coder (dossier, « Comment répondre »).

Le plan complet est dans `PROMPT_CLAUDE_CODE.md`, section 7.

## Avertissement sur les droits des textes

Le latin vient de [Divinum Officium](https://github.com/DivinumOfficium/divinum-officium) (licence MIT). Ses réponses publiques sur
l'origine des textes suffisent au propriétaire, qui l'a décidé le 28 décembre 2026
([ADR 0006](docs/decisions/0006-divinum-officium-reference-latine.md)). L'une des numérisations est annoncée pour un usage non
commercial : l'app reste gratuite.
Les traductions françaises de Divinum Officium ont des ayants droit distincts : elles ne sont **ni publiées ni
versionnées ici**. De la bibliothèque, ce dépôt n'a que dix sources, au domaine public ou sous CC BY-SA 4.0
([content/bibliotheque](content/bibliotheque/README.md)) ; des autres, seulement les fiches de droits. Voir
[docs/sources-et-droits.md](docs/sources-et-droits.md).

## Prérequis (Windows)

Node.js 22.13 ou plus, npm, Git, et le Perl de Git pour Windows. Pour l'app : Android Studio, un
émulateur ou un téléphone, et un JDK 17 ou plus dans `JAVA_HOME`.

Vérifier la machine (rien n'est installé ni modifié) :

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/setup-windows.ps1
```

## Installation

```powershell
npm install
npm run contenu                # copie de Divinum Officium sans le français (réseau, une fois), puis content/build/public.sqlite
npm run android -w @vigilia/mobile   # l'app, dans Expo Go : voir apps/mobile/README.md
```

Essayer l'app sur son propre téléphone, pas à pas : [docs/essai-sur-telephone.md](docs/essai-sur-telephone.md).
Où l'app fait attendre, et combien : [docs/performance.md](docs/performance.md).

## Commandes

| Commande | Rôle |
|---|---|
| `npm run typecheck` | Types |
| `npm run lint` | ESLint, aucun avertissement toléré |
| `npm run format:check` | Format (Prettier) ; `npm run format` corrige |
| `npm test` | Tests unitaires, sans base, réseau ni Perl |
| `npm run contenu` | Reconstruit la base publique (`contenu:sources` puis `contenu:construire`) |
| `npm run verifier-droits` | Contrôle des droits des textes, images et bases, et langue de la base publique |
| `npm run test:contenu` | Tests de la base publique (à construire d'abord) |
| `npm run test:ui` | Tests des écrans de l'app (Jest ; base publique exigée) |
| `npm run contenu:bibliotheque` | Assemble la bibliothèque (Bibles, prières, églises…) depuis `content/bibliotheque` et `content/private/bibliotheque` (hors de Git), et dit ce qui manque |
| `npm run contenu:eglises` | Relève les horaires de Confessio et les messes traditionnelles d'OpenStreetMap (réseau), pour la bibliothèque : [docs/eglises.md](docs/eglises.md) |
| `npm run contenu:dioceses` | Relève les limites des diocèses de France dans OpenStreetMap et compare nos évêques à Wikidata (réseau) : [docs/dioceses.md](docs/dioceses.md) |
| `npm run contenu:livres` | Va chercher les livres à lire dans Wikisource (réseau), pour la bibliothèque : [docs/livres.md](docs/livres.md) |
| `npm run contenu:app` | Copie la base et la bibliothèque dans l'app ; `start` et `android` de l'app le font déjà |
| `npm run contenu:comparer` | Compare la base au moteur Perl de Divinum Officium |
| `npm run contenu:non-regression` | Compare deux bases texte par texte |
| `npm run liturgie:oracle` | Oracle du calendrier et de la messe (moteur Perl de Divinum Officium, jour par jour) |
| `npm run liturgie:comparer` | Compare Vigilia à cet oracle, jour par jour, clé par clé |
| `npm run liturgie:heures` | Compare les huit heures de l'office, composées en entier, à l'oracle des heures |
| `npm run liturgie:mesurer` | Mesure la durée du calcul d'un jour, sous Node et sans compilation à la volée ; avec `-- --hours`, ses huit heures |
| `npm run test:oracle` | Tests de l'oracle (Perl et copie de Divinum Officium) |
| `npm start -w @vigilia/liturgy-cli -- day <AAAA-MM-JJ> [--explain]` | Jour calculé par le moteur, avec les décisions de rubriques encore ouvertes (base exigée) |
| `npm start -w @vigilia/liturgy-cli -- mass <AAAA-MM-JJ>` | Messe du jour : clés de l'Ordo, propres et leurs sources (base exigée) |
| `npm start -w @vigilia/liturgy-cli -- hour <AAAA-MM-JJ> <heure>` | Heure de l'office (`matins` à `compline`) : office, parties, sources (base exigée) |
| `npm run start -w @vigilia/mobile` | Lance l'app et affiche un QR code pour Expo Go (base exigée) |
| `npm run android -w @vigilia/mobile` | Ouvre l'app sur Android, dans Expo Go (base exigée) |

Toutes les commandes : [docs/contribuer.md](docs/contribuer.md).

## Structure

| Dossier | Contenu |
|---|---|
| `packages/liturgy-engine` | Moteur liturgique, TypeScript pur |
| `packages/content-schema` | Statuts de droits, fiches de sources, schémas SQLite de la base et de la bibliothèque |
| `packages/content-builder` | Construction de la base et de la bibliothèque, tri du contenu et contrôle des droits |
| `packages/content-reader` | Lecture de la base : instantané du calendrier, textes (adaptateur Node dans `./node`) |
| `packages/text-markup` | Mise en forme : d'un texte de la base aux blocs à afficher |
| `packages/liturgy-cli` | Ligne de commande de test (`day`, `mass`, `hour`) ; tests du moteur avec la base |
| `tools/reference` | Comparaison avec le moteur Perl de Divinum Officium, non-régression, mesure de performance |
| `apps/mobile` | App Expo, Android et iOS |
| `apps/website` | Site Astro (phase 11) |
| `content/bibliotheque` | Textes de la bibliothèque admis dans le dépôt, chacun avec sa licence |
| `content/sources` | Fiches de droits des sources, manifeste des actifs (`assets.json`) |
| `docs` | Documentation : commencer par [architecture.md](docs/architecture.md) et [contribuer.md](docs/contribuer.md) |

## Licence

Code sous [MPL-2.0](LICENSE). Les contenus tiers gardent leur licence : voir
[docs/sources-et-droits.md](docs/sources-et-droits.md).

## Dons

À venir : un simple lien HelloAsso, quand l'association existera. Aucun don ne débloque quoi que ce soit.
