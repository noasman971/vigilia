# Lectio du jour

Chaque jour, prier avec l'évangile de la messe du jour, celui du missel de 1962. Demandé par Nadleycode le 30 décembre 2026. Les écrans :
[parcours-utilisateur.md](parcours-utilisateur.md), « Lectio divina ». Ici : d'où vient chaque texte, comment s'écrit une méditation, et ce
qui la contrôle.

## D'où vient chaque texte

| À l'écran | Source | Recopié dans la méditation ? |
|---|---|---|
| L'évangile du jour | La référence que calcule le moteur, lue dans la Bible Fillion (`bible-fillion`) | Non : sa place seulement |
| L'oraison de la messe | Le missel de 1882 (`messe-caloen-1882`) ; sinon le latin de la base publique, dit « en latin » | Non : rien |
| Le verset d'une réflexion | La Bible Fillion | Non : sa place, et au besoin son premier et son dernier mot |
| La parole d'un Père | *La Chaîne d'or* de saint Thomas, traduction Péronne (`chaine-d-or-peronne`, `chaine-d-or-marc`) | Oui, mot pour mot, avec sa place |
| « Je demande », les réflexions, les questions, le dialogue, la résolution | Écrits pour Vigilia par une IA | Oui |
| « Si les mots manquent » | Les prières de l'app | Non |

La méthode est d'usage courant : l'évangile, une demande, trois réflexions qui partent d'un verset et finissent par une question, un
dialogue avec le Christ, une résolution. Aucun texte d'un autre site n'y est repris.

**Les méditations ne sont pas dans le dépôt** : `content/private/bibliotheque/lectio-du-jour/`, un fichier par mois, fiche `lectio-du-jour`,
`a_clarifier`. Aucun prêtre ne les a relues, et la dernière page de chacune le dit. Elles n'entrent que dans l'app d'essai.

## Écrire une méditation

- Simple et court, sans jargon. On vouvoie Dieu. Une seule idée par réflexion.
- Aucune affirmation de doctrine qui ne vienne pas de l'évangile, d'un Père ou du catéchisme.
- Aucune référence au nouveau calendrier.
- Une méditation se range par évangile et par formulaire de messe (« Tempora/Nat30 »), jamais par date : elle ressert chaque année.
- Un évangile qui revient souvent a plusieurs méditations.
- Rien qui dépende de l'année : ni « demain », ni « encore trois jours ». L'Avent, par exemple, n'a pas la même longueur d'une année à l'autre.
- Un identifiant ne sert qu'une fois, tous mois confondus : l'assemblage s'arrête sinon (« Donné deux fois »). La même messe qui revient (`Commune/C10`, la sainte Vierge le samedi) prend un numéro : `lc-11-27-28-c10-2`.
- Rien sur le saint du jour dans une méditation : la même servira un autre jour, à une autre fête du même évangile.

**Avant d'écrire un mois**, recompter avec le moteur :

```
npm run contenu:lectio -- --mois 2027-02          # ou --from 2026-12-28 --to 2027-01-31
```

Une ligne par jour : la messe (à écrire dans `days`), l'évangile, combien de jours l'ont dans l'année qui suit, et la méditation que l'app y
montrerait : écrite pour ce jour, reprise d'un autre, ou à écrire. La commande choisit comme l'app (`readLectioOfDay`), dit un nom de gravure
inconnu, et n'écrit rien. Elle lit la bibliothèque d'essai : la refaire après chaque fichier ajouté.

**Laquelle se montre** (`chooseMeditation`, `apps/mobile/src/companion/day-meditations.ts`) : celle écrite pour la messe du jour ; sinon une de
celles du même évangile, à tour de rôle, d'un jour à l'autre. Sans aucune, l'app propose de lire l'évangile.

Du 28 décembre 2026 au 27 décembre 2027, le moteur donne **176 évangiles différents** ; 112 ne servent qu'une fois, et Matthieu 5, 13-19 revient
17 fois. Le Vendredi et le Samedi saints n'ont pas d'évangile à part : leur texte est dans l'office entier du jour. L'app n'y promet pas de méditation.

**Le Jeudi saint** a deux messes. L'app montre d'abord la messe chrismale, que l'évêque célèbre le matin (Marc 6, 7-13). La lectio prend celle du soir,
la Cène du Seigneur : Jean 13, 1-15, et son oraison (`findLectioMass`, `lectio-mass.ts`).

**Écrites** : du 28 décembre 2026 au 31 décembre 2027, 279 méditations sur 176 évangiles. Aucune n'est relue.

## Le format

Document `lectio/meditations` de la bibliothèque : un objet, une méditation par identifiant (`packages/content-schema/src/day-meditations.ts`).

| Champ | Ce que c'est |
|---|---|
| `gospel` | Livre (`mt`, `mc`, `lc`, `jn`) et versets, aux numéros de la Bible Fillion |
| `days` | Formulaires de messe pour lesquels elle est écrite |
| `title`, `gravure` | Titre, et nom d'une gravure de l'app |
| `ask` | « Je demande » |
| `reflections` | Trois, chacune : `verse` (chapitre, verset, `from` et `to` pour n'en prendre qu'une partie), `text`, `father` (nom, parole, place dans la *Chaîne d'or*), `question` |
| `dialogue`, `resolution` | Le dialogue avec le Christ, la résolution |
| `review` | `null` : écrite. `{ "by", "on" }` : relue, par qui et quel jour |

## Ce qui la contrôle

`npm run contenu:bibliotheque -- --prive` s'arrête, et dit quelle méditation et quelle réflexion :

- un champ manque, est vide ou est de trop ;
- un verset de l'évangile n'est pas dans la Bible Fillion ; celui d'une réflexion est hors de l'évangile, ou ses mots `from` et `to` ne s'y
  trouvent pas une fois et une seule ;
- **la parole d'un Père n'est pas dans la *Chaîne d'or* mot pour mot, à la place dite, ou elle y est sous un autre nom.** « […] » marque une
  coupe, et les morceaux doivent se suivre dans le livre ; elle ne se met ni au début ni à la fin. Prise au milieu d'une phrase, une parole peut commencer par une majuscule et finir
  par un point que le livre n'a pas. Rien d'autre ne change.

L'app relit chaque champ. Une méditation à trous est laissée de côté, et le jour propose l'évangile.

Aucun contrôle ne juge ce que dit une réflexion. Seul un prêtre le peut.

## Au propriétaire

**Le 25 janvier, conversion de saint Paul.** Le moteur donne Luc 12, 32-34, comme Divinum Officium : `missa/Latin/Sancti/01-25r` prend
l'évangile du commun, `Commune/C5-1`. Mais l'office du même jour, chez Divinum Officium, lit une homélie sur Matthieu 19, 27-29. Quel évangile
porte le missel de 1962 ? À vérifier dans un missel imprimé ; rien n'est corrigé ici. Le 25 juin et le 26 novembre ont Matthieu 19, 27-29 : une méditation
écrite pour eux servirait aussi ce jour-là.

## Ce que garde le téléphone

Par date, dans `diary.v1` : le temps où l'on s'est arrêté, les versets gardés, la note et la résolution en cours, et si la prière est
finie. « Terminer » écrit la note et la résolution dans Mon cahier, surligne les versets dans la Bible, puis efface les deux brouillons. Rien
ne quitte le téléphone ([vie-privee.md](vie-privee.md)).
