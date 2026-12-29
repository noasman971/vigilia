# Textes de la bibliothèque dans le dépôt

Les textes que le propriétaire a admis dans le dépôt public, et eux seuls
([ADR 0016](../../docs/decisions/0016-le-melange-des-deux-versions.md), notes du 28 et du 29 décembre 2026). Les autres restent dans
`content/private/bibliotheque/`, que Git ignore.

| Dossier | Œuvre | Licence |
|---|---|---|
| `bible-glaire/` | La sainte Bible selon la Vulgate, traduction de l'abbé Glaire, notes de l'abbé Vigouroux | CC BY-SA 4.0 : [LICENCE.md](bible-glaire/LICENCE.md) |
| `bible-fillion/` | La Sainte Bible, traduction et commentaires de l'abbé Fillion, 1922-1925 | Domaine public ; citer Scriptura : [LICENCE.md](bible-fillion/LICENCE.md) |
| `bible-crampon-1894/` | La Sainte Bible, traduction du chanoine Crampon, 1894-1904 | Domaine public ; citer Scriptura : [LICENCE.md](bible-crampon-1894/LICENCE.md) |
| `chaine-d-or-marc/` | La Chaîne d'or sur saint Marc, traduction de l'abbé Péronne, 1868 | Domaine public |
| `chaine-d-or-peronne/` | La Chaîne d'or sur saint Matthieu, saint Luc et saint Jean, même traduction | Domaine public |
| `meditations-chapelet/` | Méditations des vingt mystères du chapelet, versets cités d’après la Bible Glaire | CC BY-SA 4.0 : [LICENCE.md](meditations-chapelet/LICENCE.md) |
| `messe-gueranger/` | Explications de l'ordinaire de la messe, tirées de *L'Année liturgique* de Dom Guéranger, 1911 | Domaine public |
| `messe-paroissien-1905/` | Français de l'ordinaire de la messe, *Paroissien romain très complet*, Mame, 1905 | Domaine public |
| `messe-paroissien-1913/` | Français du canon de la messe, *Nouveau paroissien romain*, Émile Solis, 1913 | Domaine public |
| `messe-caloen-1882/` | Français du propre de la messe, *Missel des fidèles* de Dom Gérard van Caloen, 1882 | Domaine public |

- **Un dossier par source**, du nom de sa fiche : `content/sources/<id>.json` dit l'auteur, l'édition, la licence et la preuve.
- **Des JSON**, et `LICENCE.md` si une mention est demandée. Forme :
  [modele-de-donnees.md](../../docs/modele-de-donnees.md), « Fichiers de la bibliothèque ».
- **Textes repris tels quels** : ni Git, ni Prettier, ni ESLint n'y touchent.
- **Une source est dans un seul des deux dossiers.** Dans les deux, `npm run contenu:bibliotheque` s'arrête et le dit.

## Admettre une source

Avec l'accord du propriétaire seulement. Un fichier retiré reste dans l'historique de Git.

1. Sa fiche a un statut publiable (`libre` ou `licence_ouverte`), avec sa preuve.
2. `isVersioned: true` à sa ligne de `packages/content-builder/src/library/library-sources.ts`.
3. Son dossier dans `.gitignore` : `!content/bibliotheque/<id>/`.
4. Son dossier passe de `content/private/bibliotheque/` à ici, sans rester là-bas. Y chercher d'abord tout nom, adresse ou chemin.
5. `npm test`, `npm run contenu:bibliotheque`, `npm run verifier-droits`. Un dossier hors de cette liste, sans fiche ou non
   publiable, est refusé.
