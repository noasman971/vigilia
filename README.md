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

**Phase 0 : fondations.** Monorepo, CI, licence, documentation, reprise du prototype de base de textes.

- La base latine se construit : 36 982 textes, 280 jours de fêtes fixes de 1960.
- Le moteur du calendrier n'existe pas encore (phase 2).
- L'app n'affiche qu'un écran « Application en construction ».
- Reste à vérifier pour clore la phase : la CI sur GitHub (rien n'est encore poussé) et l'ouverture de
  l'app sur Android (Expo Go à installer dans l'émulateur).

Le plan complet est dans `PROMPT_CLAUDE_CODE.md`, section 7.

## Avertissement sur les droits des textes

Le latin vient de [Divinum Officium](https://github.com/DivinumOfficium/divinum-officium) (licence MIT).
L'origine de certaines numérisations reste à clarifier avant publication. La base « latine » contient
aussi quelques textes à trier (notes en anglais, ordinaire de la messe de 1970).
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
npm run contenu:sources        # copie de Divinum Officium, sans le français (réseau, une fois)
npm run contenu:construire     # base publique : content/build/public.sqlite
```

## Commandes

| Commande | Rôle |
|---|---|
| `npm run typecheck` | Types |
| `npm run lint` | ESLint, aucun avertissement toléré |
| `npm run format:check` | Format (Prettier) ; `npm run format` corrige |
| `npm test` | Tests unitaires, sans base ni réseau |
| `npm run verifier-droits` | Contrôle des droits des textes, images et bases |
| `npm run test:contenu` | Tests de la base publique (à construire d'abord) |
| `npm run android -w @vigilia/mobile` | Ouvre l'app sur Android, dans Expo Go |

## Structure

| Dossier | Contenu |
|---|---|
| `packages/liturgy-engine` | Moteur liturgique, TypeScript pur |
| `packages/content-schema` | Statuts de droits, fiches de sources, schéma SQLite |
| `packages/content-builder` | Construction de la base et contrôle des droits |
| `packages/content-reader` | Lecture de la base (squelette) |
| `packages/liturgy-cli` | Ligne de commande de test (squelette) |
| `apps/mobile` | App Expo |
| `apps/website` | Site Astro (phase 11) |
| `content/sources` | Fiches de droits des sources |
| `docs` | Documentation : commencer par [architecture.md](docs/architecture.md) et [contribuer.md](docs/contribuer.md) |

## Licence

Code sous [MPL-2.0](LICENSE). Les contenus tiers gardent leur licence : voir
[docs/sources-et-droits.md](docs/sources-et-droits.md).

## Dons

À venir : un simple lien HelloAsso, quand l'association existera. Aucun don ne débloque quoi que ce soit.
