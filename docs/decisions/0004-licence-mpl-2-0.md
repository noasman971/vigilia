# 0004. Licence MPL-2.0 pour le code

- Date : 2026-12-03
- Statut : acceptée

## Contexte

- Code ouvert, porté par une association, avec des contributeurs extérieurs possibles.
- L'app doit pouvoir être distribuée sur l'App Store et Google Play.
- Les contenus tiers (textes, images, polices) ont leurs propres licences.

## Options

| Option | Pour | Contre |
|---|---|---|
| MIT ou Apache-2.0 | Très simple, compatible avec tout | Une version fermée du code peut être redistribuée sans rien publier |
| **MPL-2.0** | Les fichiers modifiés restent ouverts ; compatible avec les stores et les dépendances permissives | Un peu plus d'obligations que MIT |
| GPL-3.0 ou AGPL-3.0 | Copyleft fort | Compatibilité avec l'App Store discutée ; plus lourd pour les contributeurs |

## Choix

**MPL-2.0** pour tout le code du dépôt.

- `LICENSE` à la racine : texte obtenu par `gh api licenses/mpl-2.0`, identique octet par octet au champ
  `body` de l'API.
- Chaque `package.json` déclare `"license": "MPL-2.0"`.

## Raisons

- Ouverte et compatible avec l'App Store (décision prise avant le monorepo, voir
  [reflexions-initiales.md](../reflexions-initiales.md)).
- Copyleft par fichier : les améliorations du code restent ouvertes, sans contraindre le reste.

## Conséquences

- Contenus tiers sous leur propre licence, listés dans les fiches de `content/sources/` et dans
  `THIRD_PARTY_LICENSES.md`.
- Dépendances : éviter GPL et AGPL ; demander en cas de doute.
- Licences lues dans `package-lock.json` le 3 décembre 2026, app mobile comprise (866 paquets, hors workspaces et liens) :
  - surtout MIT, puis ISC, Apache-2.0, MPL-2.0, BSD, BlueOak ;
  - `node-forge` : « BSD-3-Clause OR GPL-2.0 », double licence : on l'utilise sous BSD-3-Clause ;
  - `caniuse-lite` : CC-BY-4.0 (données, attribution à prévoir) ;
  - `argparse` : Python-2.0 ; `big-integer`, `stream-buffers` : Unlicense ; `jsc-safe-url` : 0BSD ;
  - aucune dépendance sous GPL, AGPL ou LGPL seule.
- Contrôle automatisé : `npm run verifier-droits` lit la licence de chaque paquet de `package-lock.json`
  et échoue sur une licence absente, illisible, ou GPL, AGPL ou LGPL sans autre option. Il tourne dans
  les deux jobs de la CI. Le job « Qualité » lance aussi `npm audit --omit=dev --audit-level=high`.
- Avant toute distribution (phase 12) : reproduire les avis complets des dépendances embarquées dans
  l'app (la MIT l'exige dans toute copie), par exemple dans un écran « Licences ».
- Une licence ouverte autorise aussi une reprise payante par d'autres.
- Droits sur les contributions à clarifier avec l'association (voir `reflexions-initiales.md`, section 4).
