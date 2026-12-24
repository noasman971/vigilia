# @vigilia/website

Site de Vigilia : pages statiques, construites avec Astro. Aucun traceur, aucun cookie, aucun appel à un
service extérieur. Rien n'est en ligne.

Pages : accueil, calendrier, dons, confidentialité, crédits et licences, mentions légales, et « Page
introuvable » (`404.html`) : l'hébergeur doit la servir quand une adresse n'existe pas.

## Commandes

À la racine du dépôt, après `npm ci` :

```
npm run contenu                         # la base publique, une fois
npm run dev -w @vigilia/website         # le site en local, rechargé à chaque changement
npm run build -w @vigilia/website       # apps/website/dist
npm run preview -w @vigilia/website     # le site construit, en local
npm run test -w @vigilia/website        # sans la base
```

`dev` et `build` lisent `content/build/public.sqlite`. Si elle manque, ils s'arrêtent et donnent la
commande à lancer. `typecheck`, `lint` et `test` marchent sans elle.

Pour servir le site dans un sous-dossier : `npm run build -w @vigilia/website -- --base /dossier`.

## Le calendrier

- À la construction, `@vigilia/liturgy-engine` calcule chaque jour avec la base publique, du premier
  jour du mois en cours au 31 décembre de l'année suivante. Le site n'ajoute aucun titre et n'en corrige
  aucun. Un jour sans titre, sans classe ou sans couleur arrête la construction.
- « Aujourd'hui » n'est pas calculé à la construction : il serait faux dès le lendemain. Un petit script
  lit la date de l'appareil et choisit le jour parmi ceux de la page. Il n'envoie rien et ne garde rien.
- Sans JavaScript, le calendrier montre tous ses mois, l'un après l'autre.
- L'accueil montre le jour avec deux flèches. Il s'ouvre toujours sur aujourd'hui ; l'adresse du calendrier,
  elle, garde le jour choisi (`#j2027-05-16`).
- Après le dernier jour, le site dit qu'il doit être mis à jour. **Il faut le reconstruire au moins une
  fois par an.**
- Un jour porte « rubriques à confirmer » quand une question du registre
  (`docs/decisions-rubriques.md`) n'est pas décidée et que ses lectures diffèrent ce jour-là.

## Les pages de texte

- **Confidentialité** : brouillon tiré de `docs/vie-privee.md`. Les deux changent ensemble. Un écart connu : la
  page dit que le serveur de la carte des messes connaît la zone affichée ; le document est à préciser.
- **Crédits et licences** : le lien, la licence et le commit de Divinum Officium sont lus dans
  `content/sources/do-latin.json` et `packages/content-builder/divinum-officium.json`. Un test compare
  l'avis de licence à `docs/sources-et-droits.md`.
- **Dons** et **mentions légales** : pages prêtes, contenu à fournir par le propriétaire.
- Un contenu qui manque porte la marque « À fournir » (`src/components/ToProvide.astro`). Ne rien écrire
  à la place. Liste : `grep -rn "<ToProvide />" apps/website/src/pages`.
- « Brouillon à relire par un juriste » vient de `isLegalDraft`, à ôter page par page après la relecture.

**Avant toute mise en ligne** : plus aucune marque « À fournir », les deux brouillons relus, et les droits
des numérisations clarifiés (ADR 0006).

## Changer l'apparence

Couleurs, polices, tailles et espacements sont dans un seul fichier : `src/styles/tokens.css`. La mise en
page est dans `src/styles/global.css`, qui se sert de ces valeurs. Les polices sont celles du système.
`test/colors.test.ts` lit les couleurs et refuse un texte sous 4,5:1, en clair et en sombre.

**Couleur du jour.** L'en-tête et le bandeau prennent la couleur de l'office du jour. Le blanc est rendu par
de l'or et s'appelle toujours « blanc » ; le noir est éclairci. Un court script écrit dans chaque page
(`src/calendar/day-color.ts`) la pose avant l'affichage, d'après la date de l'appareil. Sur l'accueil et le
calendrier, elle suit ensuite le jour choisi. Sans JavaScript, ou hors du calendrier, la teinte est neutre.

**Gravure.** Le bandeau de l'accueil garde la place d'une gravure. Ses rayons sont tracés par calcul
(`src/build/engraved-rays.ts`) et ne représentent rien. La gravure attend l'accord du propriétaire.

## Astro sans sharp

Astro demande `sharp`, un outil d'images, en dépendance facultative. Ses binaires (`@img/…`) contiennent
du code sous LGPL, que `npm run verifier-droits` refuse. Le site ne transforme aucune image : il n'en a
pas besoin. Le montage :

- `sharp-absent/` est un paquet vide nommé `sharp`. L'appeler donne une erreur claire.
- Dans le `package.json` de la racine, `devDependencies` et `overrides` mettent ce paquet à la place du
  vrai `sharp`, pour tout le dépôt. Aucun dossier `@img` n'est installé.
- `astro.config.ts` choisit `passthroughImageService()` : Astro sert les images telles quelles.

Le contrôle des droits n'est pas modifié. Si un autre paquet du dépôt a un jour besoin du vrai `sharp`, ce
montage est à revoir.

`npm audit` signale quand même `sharp`, d'après son nom et son numéro de version : le code visé n'est pas
installé.

## Version et télémétrie d'Astro

- Astro est fixé à la version exacte 6.4.8, en dépendance de développement : rien d'Astro n'est embarqué
  dans l'app, et le site publié n'est fait que de fichiers.
- `npm audit` complet signale des failles d'Astro 6.4.8, dont une critique, corrigées dans Astro 7. Celles
  du rendu à la demande, des îlots et du traitement d'images ne concernent pas ce site, qui ne s'en sert
  pas. Une autre touche `esbuild` et le serveur de développement sous Windows : ne pas exposer
  `npm run dev` sur un réseau. `npm audit --omit=dev`, celui de la CI, ne les voit pas.
- `scripts/astro.js` coupe la télémétrie (`ASTRO_TELEMETRY_DISABLED`) puis lance Astro. Il marche sous
  Windows, macOS et Linux. Passer par les scripts npm, pas par `npx astro`.

## Limites

`tsc` et Prettier ne lisent pas les fichiers `.astro` : il faudrait `@astrojs/check` et
`prettier-plugin-astro`, deux dépendances de plus. Ces fichiers restent donc courts ; le code est dans des
fichiers `.ts`, contrôlés et testés.
