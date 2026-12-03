# @vigilia/website

Emplacement du site web de Vigilia (nom provisoire). **Vide pour l'instant** : le site sera construit en
phase 11.

## Ce qui est prévu

- Un site **statique**, fait avec [Astro](https://astro.build).
- Il utilisera `@vigilia/liturgy-engine`, le même moteur que l'app, sans Expo ni React Native.
- Aucun compte, aucune télémétrie, aucun traceur, comme l'app.

## Son rôle

- **Dons** : un simple lien vers HelloAsso. Aucun don ne débloque quoi que ce soit.
- **Confidentialité** : ce que l'app stocke, où, et comment l'effacer.
- **Mentions légales** de l'association.
- **Calendrier public** : le jour liturgique et les fêtes à venir, calculés par le moteur.
- Crédits et licences des contenus.

Les textes juridiques seront relus par une personne compétente avant la mise en ligne.

## État actuel

Ce dossier ne contient qu'un `package.json` minimal, sans dépendance ni script. Il existe pour que la place du
site soit réservée dans le monorepo (`apps/*`). Sans script, il est sauté par `npm run typecheck`,
`npm run lint` et `npm test` à la racine, qui délèguent avec `--if-present`.
