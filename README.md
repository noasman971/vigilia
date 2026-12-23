# Vigilia

Application de prière selon les livres liturgiques de 1962 : messe, office divin, calendrier, dévotions.
Android et iOS avec le même code, plus un petit site web. « Vigilia » est un nom provisoire.

## Principes

- **Gratuite** : rien de verrouillé, aucun achat, aucune publicité. Financée par des dons à une association.
- **Hors ligne** : tout ce qui sert à prier marche sans réseau.
- **Sans compte** : aucun backend, aucune télémétrie, aucun traceur. Rien ne quitte le téléphone.
- **Exacte** : le latin de 1962 est la référence, le calendrier suit les rubriques de 1960, chaque texte
  affiche sa source.
- **Droits respectés** : aucun texte, audio, image ou partition sans droits clairs, et c'est vérifié
  automatiquement.

## État

**Phase 2, moteur du calendrier et messe en ligne de commande : finie** (lots P00 à P17, 23 décembre
2026 ; tag `phase-2` après le merge de sa dernière pull request). Phase 0, fondations, et phase 1,
contenu latin et droits : terminées (tags `phase-0` et `phase-1`). Suite : phase 3, l'app.

- La base latine se reconstruit en une commande (`npm run contenu`) : 36 661 textes, 336 fêtes fixes
  de 1960 (279 jours, plus une fête sans date fixe), et les 25 remplacements du temporal de 1960.
  Schéma version 2 (ADR 0008), chaque texte avec sa source.
- Le contenu qui n'est pas du latin de 1962 (notes en anglais, ordinaire de la messe de 1970, autres
  rites) est écarté par des règles nommées, et un contrôle de langue le surveille.
- Fidélité à Divinum Officium mesurée en une commande : 36 036 sections identiques sur 36 039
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
  sur les 39 clés comparées (3 écarts `missa.color` classés `divinum-officium-bug` : coquille du
  titre du 3 février 2020, 2025 et 2031) ; les écarts des réglages viennent tous d'une décision du
  registre. Pas encore calculé : le temps liturgique (Avent, Carême…) comme une valeur (phase 4).
  Conception : ADR 0008 ; questions de rubriques, toutes encore à valider :
  [docs/decisions-rubriques.md](docs/decisions-rubriques.md), avec le dossier de validation, point
  par point, et l'impact mesuré de chaque option (lot P15) :
  [docs/validation-des-rubriques.md](docs/validation-des-rubriques.md).
- Ligne de commande (`@vigilia/liturgy-cli`, lot P16) : `day <AAAA-MM-JJ> [--explain]` et
  `mass <AAAA-MM-JJ>`, avec les décisions de rubriques encore ouvertes que le jour consulte.
- Performance (`npm run liturgie:mesurer`, lot P17) : un jour (office, plan et propres de la messe)
  prend environ 0,5 ms de médiane sur le poste de développement, environ 2,5 ms sans compilation à la
  volée. Sur un téléphone : pas encore mesuré (phase 3). Voir [docs/calendrier.md](docs/calendrier.md),
  « Performance ».
- Reste au propriétaire : répondre, point par point, aux questions de rubriques du dossier de
  validation. Rien ne bloque la suite : la plupart des réponses changent un réglage ; quelques-unes
  demanderaient une option nouvelle, à coder (dossier, « Comment répondre »).
- L'app n'affiche qu'un écran « Application en construction » (vérifié sur émulateur Android).

Le plan complet est dans `PROMPT_CLAUDE_CODE.md`, section 7.

## Avertissement sur les droits des textes

Le latin vient de [Divinum Officium](https://github.com/DivinumOfficium/divinum-officium) (licence MIT).
L'origine de certaines numérisations reste à clarifier avant publication : le dépôt reste privé d'ici là.
Les traductions françaises de ce dépôt ont des ayants droit distincts : elles ne sont **ni publiées ni
versionnées ici**. Voir [docs/sources-et-droits.md](docs/sources-et-droits.md).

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
```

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
| `npm run contenu:comparer` | Compare la base au moteur Perl de Divinum Officium |
| `npm run contenu:non-regression` | Compare deux bases texte par texte |
| `npm run liturgie:oracle` | Oracle du calendrier et de la messe (moteur Perl de Divinum Officium, jour par jour) |
| `npm run liturgie:comparer` | Compare Vigilia à cet oracle, jour par jour, clé par clé |
| `npm run liturgie:mesurer` | Mesure la durée du calcul d'un jour, sous Node et sans compilation à la volée |
| `npm run test:oracle` | Tests de l'oracle (Perl et copie de Divinum Officium) |
| `npm start -w @vigilia/liturgy-cli -- day <AAAA-MM-JJ> [--explain]` | Jour calculé par le moteur, avec les décisions de rubriques encore ouvertes (base exigée) |
| `npm start -w @vigilia/liturgy-cli -- mass <AAAA-MM-JJ>` | Messe du jour : clés de l'Ordo, propres et leurs sources (base exigée) |
| `npm run android -w @vigilia/mobile` | Ouvre l'app sur Android, dans Expo Go |

Toutes les commandes : [docs/contribuer.md](docs/contribuer.md).

## Structure

| Dossier | Contenu |
|---|---|
| `packages/liturgy-engine` | Moteur liturgique, TypeScript pur |
| `packages/content-schema` | Statuts de droits, fiches de sources, schéma SQLite |
| `packages/content-builder` | Construction de la base, tri du contenu et contrôle des droits |
| `packages/content-reader` | Lecture de la base : instantané du calendrier, textes (adaptateur Node dans `./node`) |
| `packages/liturgy-cli` | Ligne de commande de test (`day`, `mass`) ; tests du moteur avec la base |
| `tools/reference` | Comparaison avec le moteur Perl de Divinum Officium, non-régression, mesure de performance |
| `apps/mobile` | App Expo |
| `apps/website` | Site Astro, statique : accueil, calendrier, pages d'information ([README](apps/website/README.md)) |
| `content/sources` | Fiches de droits des sources, manifeste des actifs (`assets.json`) |
| `docs` | Documentation : commencer par [architecture.md](docs/architecture.md) et [contribuer.md](docs/contribuer.md) |

## Licence

Code sous [MPL-2.0](LICENSE). Les contenus tiers gardent leur licence : voir
[docs/sources-et-droits.md](docs/sources-et-droits.md).

## Dons

À venir : un simple lien HelloAsso, quand l'association existera. Aucun don ne débloque quoi que ce soit.
