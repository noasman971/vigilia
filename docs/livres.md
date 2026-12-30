# Livres

Lire un livre entier, hors ligne, et reprendre où l'on s'est arrêté (issue 28 du dépôt). Un seul livre pour l'instant : *L'Imitation de
Jésus-Christ*, traduite par Lamennais. Code : `apps/mobile/src/books/`, écrans `apps/mobile/src/screens/books/`, commande
`packages/content-builder/src/books/`. Choix des livres et droits : [etudes/bibliotheque.md](etudes/bibliotheque.md).

## Règles

- **Le texte se montre tel que sa source le donne.** Rien n'est modernisé, corrigé ni complété ; un passage absent s'affiche absent.
- **Aucun texte de livre dans Git.** La commande va le chercher et l'écrit dans `content/private/bibliotheque/`. Les tests ont un livre
  inventé.
- **Rien au bas des écrans.** L'édition, la licence et ce qui manque sont dans « À propos de ce livre ».
- **Un livre par PR**, avec sa fiche dans `content/sources/`.

## Dans l'app

| Écran | Adresse | Ce qu'on y fait |
|---|---|---|
| Livres | `/livres` | La liste : titre, auteur, traducteur. Au-dessus de l'étagère de l'app d'essai |
| Table | `/livre/imitation` | « Commencer la lecture », puis « Reprendre la lecture » ; les parties se déplient ; « Vous en êtes là » marque le chapitre |
| Lecture | `/livre/imitation/3.21` | Un chapitre par page. En bas, le chapitre suivant et le précédent. En haut, la taille du texte, l'interligne et la lumière |
| À propos | `/livre/imitation/a-propos` | Édition, lien, licence, ce qui reste à vérifier, ce qui n'y est pas, fautes d'impression corrigées par la source |

- **Reprise** : la place est la première ligne visible, et la part déjà passée de cette ligne. Elle tient donc si la taille du texte change. Une
  place par livre, sans limite de temps. Gardée à l'ouverture d'un chapitre, à chaque arrêt de la page et quand l'app passe derrière une autre.
- **Un chapitre recouvert par un autre se tait** : iOS lui dit « défilement fini » quand une page le couvre, et sa place aurait remplacé
  celle qu'on lit (vu sur l'iPhone simulé, tenu par un test).
- Couper « Reprendre là où j'étais » oublie les places ; « Effacer mes données » aussi. Elles ne sont pas dans la sauvegarde
  ([vie-privee.md](vie-privee.md)).
- **Livre absent** (un clone, la CI) : il n'est pas dans la liste, et son adresse dit qu'il n'est pas dans cette version. Pendant
  leur installation, l'écran dit que les livres s'installent ; arrêtée, il dit pourquoi, avec « Réessayer ».

Pas encore : surligner, annoter, partager, chercher dans un livre. L'issue 28 les laisse pour une autre demande.

## Le format d'un livre

Trois sortes de documents, dans la base des livres. Types : `packages/content-schema/src/book-documents.ts`.

| Document | Contenu |
|---|---|
| `books` | La liste : pour chaque livre, titre, auteur, traducteur. Chaque source y donne sa part (`parts`) |
| `book/<livre>` | Ce qu'est le livre (édition, lien, jour du relevé, ce qui n'y est pas, fautes corrigées par la source), ses parties et leurs chapitres |
| `book/<livre>/<chapitre>` | Le texte d'un chapitre, un alinéa par ligne. ⟦ ⟧ : italiques du livre. `{ "centered": … }` : une ligne au milieu |

- **Repère stable** : livre, chapitre, rang de l'alinéa : `imitation`, `3.21`, 4. Un chapitre sans numéro a le rang 0 de sa partie (`4.0`). Le
  livre est lié à une édition, dont l'empreinte est contrôlée : un rang ne bouge pas sans qu'on le sache. Une autre édition prendrait un
  autre nom.

## Une base à part

Depuis le 30 décembre 2026, les livres ont leur base : `livres.sqlite`, livrée sous `livres.db`. Avant, ils étaient dans la bibliothèque.

- **Pourquoi.** Une base se remplace entière quand un seul de ses octets change. Avec les Bibles, chaque livre ajouté aurait fait
  réinstaller 120 Mo sur le téléphone. Seule la base des livres se réinstalle maintenant.
- **Même schéma, même code, mêmes règles** que la bibliothèque : fiche, statut, document `sources`, versions publique et privée,
  `verifier-droits`. Une source y va si `library-sources.ts` la marque `isBook`. La construction refuse un livre dans la bibliothèque, et
  un autre texte dans la base des livres : l'app ne l'y chercherait pas.
- **Moins de place.** Un chapitre se range sur des pages entières, et le bout de la dernière est perdu. Avec les pages ordinaires de SQLite
  (4 096 octets), *L'Imitation* prenait 1,6 octet par octet de texte ; avec les plus petites (512), 1,1. Pas un mot ne change.

| Taille des pages | *L'Imitation*, 379 Ko de textes | Rapport |
|---|---|---|
| 4 096 octets, celle de la bibliothèque | 618 Ko | 1,63 |
| 1 024 octets | 437 Ko | 1,16 |
| **512 octets, celle des livres** | 414 Ko | 1,09 |

- **Le prix** : un texte se lit quatre fois moins vite, soit 0,14 ms au lieu de 0,03 (Mac M1, mesuré sur toute la bibliothèque). Un écran ne lit
  qu'un chapitre à la fois. La bibliothèque garde ses pages : plus petites, elles la ralentiraient et ne lui feraient rien gagner (− 6 % au mieux).
- **Dans l'app** : `useBookLibrary` (`library/library-context.tsx`). Chaque base s'installe de son côté ; si celle des livres s'arrête,
  l'écran le dit et propose de réessayer, et les Bibles s'ouvrent quand même.

## Aller chercher les livres : `npm run contenu:livres`

Une requête par livre, à Wikisource. Relancer ensuite `npm run contenu:bibliotheque`, puis `npm run contenu:app`.

La commande lit la page, la découpe, et **s'arrête au moindre écart** : balise inconnue, nombre ou ordre des chapitres, titre qui n'a pas les
mots de la table imprimée, numéros des alinéas, fin du texte non marquée, mot coupé par une page et absent de la liste. Ce que le livre
imprimé fait de travers est écrit un par un dans la recette (`imitation.ts`).

- **Texte contrôlé** : l'empreinte du résultat est dans la recette. Si Wikisource change le texte, la commande ne l'écrit pas : elle le range
  dans `.cache/livres/`, donne la nouvelle empreinte, et une personne compare avant de l'accepter.
- **Mots coupés par la page imprimée** : la source garde le trait de fin de page (« Évan- gile »). Neuf mots, recollés d'après une liste écrite.

**Tailles** (29 décembre 2026). *L'Imitation* est mesurée en entier. Pour les trois autres livres accordés, le texte est mesuré sur les pages de
Wikisource, préfaces comprises et notes ôtées ; leur place dans la base est **calculée** avec le rapport de *L'Imitation* (1,2 octet par
octet de texte nu, depuis la base à part).

| Livre | Texte | Dans la base |
|---|---|---|
| *L'Imitation de Jésus-Christ*, 115 chapitres | 357 Ko (fichier : 381 Ko) | 421 Ko, mesuré le 30 décembre 2026 (610 Ko avant la base à part) |
| *Introduction à la vie dévote* | 612 Ko | environ 0,7 Mo |
| *Le Combat spirituel* | 343 Ko | environ 0,4 Mo |
| *Traité de la vraie dévotion à la Sainte Vierge* | 277 Ko | environ 0,3 Mo |

Les quatre ensemble : environ 1,9 Mo. Le plafond des bases (`apps/mobile/export-budget.json`) laisse 7,3 Mo.

## *L'Imitation* : ce qui n'y est pas, et les fautes qui restent

- **Pas pris** : la préface et les avis de l'édition de 1890, les réflexions de Lamennais à la fin des chapitres (170 000 signes, la moitié du
  texte gardé), les notes et les renvois à la Bible. L'issue 28 veut la traduction seule.
- **Titres** : les mots du chapitre, avec les minuscules de la table imprimée. Quatre titres (III, 24, 44 et 58 ; IV, 2), que la table change
  d'un mot, sont écrits dans la recette.
- **Huit fautes d'impression** sont corrigées par Wikisource ; « À propos de ce livre » les donne toutes.

**Fautes de la transcription.** Wikisource dit ce livre « validé ». Mais page par page, 285 n'ont été relues face au livre imprimé que par une
personne, et 61 par deux (lu le 29 décembre 2026). Une quarantaine de fautes y restent, trouvées par un correcteur d'orthographe et une
recherche de mots coupés. L'app les montre telles quelles. Elles viennent sans doute de la copie, pas du livre
(**supposé** : aucune page n'a été comparée à l'image du livre). Le bon endroit où les corriger est Wikisource, page par page, face à l'image ;
il suffira ensuite de relancer la commande.

| Pages du livre imprimé | Ce que montre la transcription |
|---|---|
| 43 | « la la chair », « a grand peine » |
| 48, 52, 57, 62, 71, 74 | « su perbe », « pré munir », « se rions », « re luisait », « en tendu », « re venez » |
| 76, 82 | « pou vaient », « pou vons », « ma lice », « de mander » |
| 85 | « corur » |
| 94, 141, 296 | Une espace avant beaucoup de points et de virgules ; « tour mente », « vous - même », « coeur », « Jésus -Christ » |
| 117 | « con fesse », « es prit » |
| 120 | « douleur,parce » |
| 142 | Un point de trop : « bientôt. peut », « en vous. le mieux » |
| 164, 184, 190, 195 | « pour raient », « ré. pondrez », « se rez », « suc combe » |
| 203, 211, 212, 234 | « pas seraient », « as sez », « pour rai-je », « re posent » |
| 244, 250, 256, 264, 267 | « aupa ravant », « pé cheur », « sa gesse », « se courir », « convoi tises » |
| 288, 314, 329 | « peu ples », « doc trine », « con jure » |
| Livre IV, chapitre IV | Un point de trop : « sauver. pour » |

La liste n'est peut-être pas complète : une faute qui fait un autre mot juste ne se voit pas ainsi.

## Ce qui a été essayé

iPhone 17e simulé, Expo Go 58, le 29 décembre 2026, avec le vrai livre : la liste, la table, la lecture, « À propos » ; les trois lumières ; texte
à 200 % ; écran couché ; ce que lit le lecteur d'écran, dans l'arbre de l'app ; app fermée puis rouverte, même ligne à la même hauteur.

**Pas testé** : un vrai iPhone, Android, VoiceOver et TalkBack à la voix, le livre lu du début à la fin par une personne.
