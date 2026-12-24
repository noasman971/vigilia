# @vigilia/website

Site de Vigilia : pages statiques, construites avec Astro. Aucun traceur, aucun cookie, aucun appel à un
service extérieur. Rien n'est en ligne.

Pages : accueil, messe du jour, ordinaire de la messe, calendrier, prières, l'application, soutenir,
confidentialité, crédits et licences, mentions légales, et « Page introuvable » (`404.html`) : l'hébergeur doit
la servir quand une adresse n'existe pas.

## Commandes

À la racine du dépôt, après `npm ci` :

```
npm run contenu                             # la base publique, une fois
npm run dev -w @vigilia/website             # le site en local, rechargé à chaque changement
npm run build -w @vigilia/website           # le site public, dans apps/website/dist
npm run preview -w @vigilia/website         # le site public construit, en local
npm run apercu -w @vigilia/website          # le site complet, avec les fichiers privés du poste
npm run test -w @vigilia/website            # sans la base
npm run test:contenu -w @vigilia/website    # avec la base : construit le site deux fois
```

`dev`, `build` et `apercu` lisent `content/build/public.sqlite`. Si elle manque, ils s'arrêtent et donnent la
commande à lancer. `typecheck`, `lint` et `test` marchent sans elle.

Pour servir le site dans un sous-dossier : `npm run build -w @vigilia/website -- --base /dossier`.

## Les images, les polices et les textes français

Ils ne sont pas dans le code. Le site les cherche par leur chemin, dans cet ordre :

1. `apps/website/contenu/`, publié. Une image ou un texte n'y entre qu'avec sa preuve de droits : fiche dans
   `content/sources/`, et ligne dans `content/sources/assets.json` pour un fichier binaire.
2. `content/private/site/`, **pour l'aperçu seulement**. Git ignore ce dossier.

Les polices viennent aussi de `apps/mobile/assets/fonts/`, si elles y sont.

Quand un fichier obtient ses droits, il suffit de le déplacer du second dossier au premier, au même chemin. Le
code ne change pas. Un fichier absent n'arrête rien : des rayons remplacent une gravure, le latin remplace le
français, et ce que rien ne remplace n'est pas montré (pages Prières et Ordinaire, liens compris).

| Fichier | Contenu |
|---|---|
| `img/*.webp` | Gravures : `autel`, `elevation`, `saints`, `communion`, `croix` |
| `img/*.jpg` | Chapelets (`<clé>.jpg`) et écrans de l'application (`app-<clé>.jpg`) |
| `polices/` | Cormorant et EB Garamond, et leurs licences |
| `missel/`, `gravures/` | L'ordinaire de la messe, page à part montrée dans un cadre |
| `titres.json`, `versets.json`, `evangiles.json` | Par date `AAAA-MM-JJ` |
| `saints.json` | Par jour `MM-JJ` |
| `prieres.json`, `chapelets.json`, `messes.json` | Formes décrites dans `src/content/site-content.ts` et `src/build/content-files.ts` |

`apercu` écrit dans `.cache/apercu-site/`, jamais dans `dist/`, et ne sert le site que sur le poste.
`test-content/private-content.test.ts` construit le site avec un faux dossier privé et vérifie que rien n'en
passe dans la version publique.

## Le calendrier et la messe

- À la construction, `@vigilia/liturgy-engine` calcule chaque jour et chaque messe avec la base publique, du
  premier jour du mois en cours au 31 décembre de l'année suivante. Un jour sans titre, sans classe ou sans
  couleur arrête la construction ; une prière que nomme la messe et que la base n'a pas, aussi.
- Le latin de la messe est celui du moteur. `src/content/mass-lines.ts` le découpe en lignes et en ôte les
  marques d'édition ; il ne change aucun mot. Une traduction absente s'affiche « Traduction à fournir ».
- Les conclusions des oraisons et le « Deo gratias » de l'épître s'affichent comme dans la maquette : sans le
  répons.
- « Aujourd'hui » n'est pas calculé à la construction : il serait faux dès le lendemain. Le navigateur lit la
  date de l'appareil. Il n'envoie rien.
- Après le dernier jour, le site dit qu'il doit être mis à jour. **Il faut le reconstruire au moins une fois
  par an.**
- Les questions de rubriques ouvertes (`docs/decisions-rubriques.md`) ne sont pas signalées jour par jour : la
  fiche du calendrier porte une phrase générale.

## Comment les pages se dessinent

- Les vues (`src/views/`) sont des fonctions qui rendent du HTML. La construction et le navigateur se servent
  des mêmes.
- Chaque page a sa vraie adresse et existe sans JavaScript ; le calendrier y montre alors tous ses mois.
- Avec JavaScript, un lien change le contenu sans recharger. Le jour, la langue et la taille choisis restent
  d'une page à l'autre, en mémoire seulement (`src/client/`). Recharger revient à aujourd'hui.
- Seul le missel, s'il est là, garde ses réglages et le jour ouvert dans le navigateur (`localStorage`).

## Les pages de texte

- **Confidentialité** : brouillon tiré de `docs/vie-privee.md`. Les deux changent ensemble. Un écart connu : la
  page dit que le serveur de la carte des messes connaît la zone affichée ; le document est à préciser.
- **Crédits et licences** : le lien, la licence et le commit de Divinum Officium sont lus dans
  `content/sources/do-latin.json` et `packages/content-builder/divinum-officium.json`. Un test compare
  l'avis de licence à `docs/sources-et-droits.md`. Ce que la page dit des polices, des gravures et des
  traductions suit les fichiers présents.
- **Soutenir** et **mentions légales** : pages prêtes, contenu à fournir par le propriétaire.
- Un contenu qui manque porte la marque « À fournir ». Ne rien écrire à la place. Liste :
  `grep -rnE "ToProvide( />|\()" apps/website/src`.
- « Brouillon à relire par un juriste » vient de `isLegalDraft`, à ôter page par page après la relecture.

**Avant toute mise en ligne** : plus aucune marque « À fournir », les deux brouillons relus, les droits des
numérisations clarifiés (ADR 0006), et les phrases de maquette revues : la dernière ligne du pied de page, le
titre de l'onglet de l'accueil, et ce que le site dit au présent d'une application encore en construction.

## Changer l'apparence

Les couleurs sont dans `src/styles/tokens.css`. La mise en page, dans `src/styles/global.css`, reprend la
maquette règle par règle ; ce que le site ajoute est à la fin du fichier. `test/colors.test.ts` refuse un texte
sous 4,5:1, en clair et en sombre.

**Couleur du jour.** L'en-tête prend la couleur de l'office du jour montré. Le blanc est rendu par de l'or et
s'appelle toujours « blanc ». Un court script écrit dans chaque page (`src/content/day-color.ts`) la pose avant
l'affichage, d'après la date de l'appareil. Sans JavaScript, ou hors du calendrier, elle reste violette.

**Rayons.** Tracés par calcul (`src/content/engraved-rays.ts`), ils ne représentent rien.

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
