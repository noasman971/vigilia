# Sources et droits

Ce document n'est pas un avis juridique. Il dit ce qui a été lu et ce qui reste à établir.

## Règles

- **Aucun texte, audio, image, police ou partition sans droits clairs.**
- Chaque source a une fiche dans `content/sources/<id>.json` : auteurs, édition, lien, licence,
  statut, preuve, note, relecture.
- **Liste blanche** : seuls les statuts `libre` et `licence_ouverte` entrent dans la base publique.
  Tout autre statut, même ajouté plus tard, reste dehors.
- Deux bases : publique (publiable) et privée (travail local, jamais diffusée ni versionnée).
- Une numérisation peut avoir ses propres conditions, même si l'œuvre est libre.
- Un accord pour l'app ne vaut pas accord pour le dépôt public : les deux se notent à part.
- En France, la durée des droits est de 70 ans après la mort de l'auteur (CPI, L123-1), ou 70 ans après
  la publication pour une œuvre collective (L123-3).

| Statut | Base publique | Sens |
|---|---|---|
| `libre` | oui | Domaine public, preuve à l'appui |
| `licence_ouverte` | oui | Licence ouverte (MIT, CC0, CC BY…), preuve à l'appui |
| `a_clarifier` | non | Droits incertains |
| `autorisation_requise` | non | Accord écrit nécessaire |

## Contrôle automatique : `npm run verifier-droits`

Il échoue (code 1) si :

- une fiche est invalide, incomplète, ou si son `id` diffère du nom du fichier ;
- `content/sources/actifs.json` manque, est invalide, ou déclare un fichier absent ;
- un actif déclaré a un statut non publiable, ou son SHA-256 ne correspond plus au fichier ;
- un fichier suivi ou ajoutable par Git :
  - se trouve sous `content/private/`, `content/build/` ou `.cache/` ;
  - est une base SQLite, reconnue à son nom (`.sqlite`, `.sqlite3`, `.db`, `.db3`, `.s3db`, `.sl3` et
    leurs fichiers annexes) ou à son en-tête (`SQLite format 3`), quelle que soit son extension ;
  - se trouve sous `content/` sans être une fiche `content/sources/*.json` (ou un `README.md`) ;
  - est un média (police, image, audio, vidéo, partition, document : liste `DECLARED_MEDIA_EXTENSIONS`)
    ou un fichier binaire (octet nul dans ses 8 000 premiers octets), sans déclaration dans `actifs.json` ;
- la base publique contient un texte d'une source non publiable, sans fiche, ou dans une autre langue
  que le latin (colonne `langue`) ;
- une dépendance npm de `package-lock.json` n'a pas de licence, a une licence illisible, ou n'est sous
  GPL, AGPL ou LGPL sans autre option.

Code 2 : le contrôle n'a pas pu se faire (Git absent, dossier hors d'un dépôt).
Il tourne en local et dans les deux jobs de la CI.

Ce qu'il **ne voit pas** :

- un texte liturgique copié dans un fichier texte ordinaire hors de `content/` (`docs/`, code) ;
- un texte d'une autre langue étiqueté `la` dans la base publique : voir la fiche `do-latin` plus bas ;
- les fichiers `LICENSE` des dépendances : il lit seulement la licence déclarée sur npm.

## Fiches actuelles

### `do-latin` : Divinum Officium, textes latins

| Champ | Valeur |
|---|---|
| Statut | **`licence_ouverte`, provisoire** : entre dans la base publique, en attente de la décision du propriétaire |
| Auteurs | Équipe du projet Divinum Officium (saisie et adaptation des textes) |
| Édition | Dépôt `DivinumOfficium/divinum-officium`, commit `12159e7156102b5c1aad29c612beab281ea96ec5` : `web/www/missa/Latin`, `web/www/horas/Latin`, `web/www/Tabulae/Kalendaria` |
| Lien | <https://github.com/DivinumOfficium/divinum-officium> |
| Licence | MIT, Copyright (c) 2026 Divinum Officium |
| Preuve | Fichier `LICENSE` à la racine du dépôt, au commit épinglé |

**Doute à trancher par le propriétaire.** Selon `web/www/horas/Help/credits.html` (au commit épinglé) :

- le latin vient d'abord d'une numérisation du Bréviaire romain de Ratisbonne (1888), faite par
  l'University of St Michael's College de Toronto ;
- cette numérisation est annoncée pour un usage personnel, éducatif et non commercial ;
- le texte a ensuite été adapté sur des bréviaires de 1943 à 1962 ;
- la Vulgate accentuée a été fournie par l'abbaye Saint-Joseph de Clairval.

Le statut `licence_ouverte` reprend la décision du prototype. Les conditions de ces numérisations
restent **à clarifier** avant toute publication. L'[ADR 0006](decisions/0006-divinum-officium-reference-latine.md)
est donc seulement **proposée** : options A et B, à trancher par le propriétaire. Rien ne se publie avant.

**Contenu à trier.** La langue d'un texte vient de son dossier (`Latin`), pas du texte lui-même.
Vérifié le 3 décembre 2026 dans la base publique, sous `do-latin` et `la` :

- 42 sections `Comment`, notes en anglais de Divinum Officium ;
- des leçons en anglais, par exemple `horas/Sancti/04-23`, section `Lectio94` ;
- `missa/Ordo/OrdoN`, l'ordinaire de la messe de **1970**, et `missa/Ordo/Ordo67`, une variante
  postérieure à 1962. Ils sont hors des livres de 1962, et leurs droits ne sont **analysés nulle part**.

Exclusion proposée en phase 1, avec l'accord du propriétaire : voir l'ADR 0006, « Contenu à trier ».

### `do-francais` : Divinum Officium, textes français

| Champ | Valeur |
|---|---|
| Statut | **`a_clarifier`** : jamais dans la base publique ni dans le dépôt |
| Auteurs cités | Abbaye du Barroux (propres), Sancta Missa (ordinaire), Introibo.fr (messe, hymnes), Crampon modifié (Nouveau Testament), Fillion (Ancien Testament, psautier), Labergerie 1956 (reste de l'office) |
| Édition | Même commit : `web/www/missa/Francais`, `web/www/horas/Francais` |
| Licence | MIT pour le dépôt, mais les crédits attribuent les textes à des ayants droit distincts |
| Preuve | `credits.html` : les traductions du propre sont « l'œuvre et la propriété » de l'abbaye du Barroux. Les autres sources sont citées sans attribution texte par texte |

Seule la base privée `content/private/prive.sqlite` contient ce français, pour le travail local.
Il n'est récupéré que sur demande (`npm run contenu:sources -- --prive`), jamais en CI : il n'entre donc
pas dans le cache de GitHub Actions.

### `actifs.json` : images de l'app

Chaque actif déclare `chemin`, `origine`, `licence`, `statut`, `preuve` et `sha256`.

| Fichier | Licence | Statut | Remarque |
|---|---|---|---|
| `apps/mobile/assets/images/icon.png` | MIT (650 Industries, Expo) | `licence_ouverte` | Modèle Expo 58.0.37, sans modification |
| `apps/mobile/assets/images/android-icon-foreground.png` | MIT (650 Industries, Expo) | `licence_ouverte` | Idem |
| `apps/mobile/assets/images/splash-icon.png` | MIT (650 Industries, Expo) | `licence_ouverte` | Idem |

Ces images montrent le **logo d'Expo**, une marque que la licence ne couvre pas. Elles sont provisoires et
**à remplacer avant toute publication**. Détails et SHA-256 : `apps/mobile/ASSETS.md`.

## Traductions françaises : situation au 1er décembre 2026

Tableau repris de [reflexions-initiales.md](reflexions-initiales.md), section 6. Aucune de ces
traductions n'est intégrée. **Chaque source se décide avec le propriétaire avant tout téléchargement.**

| Texte | Sert à | Situation | Verdict |
|---|---|---|---|
| Fillion (m. 1927) | Bible | Retouche de Sacy (m. 1684), selon sa préface | Libre a priori |
| Fillion, *Nouveau psautier*, 1917 | Psaumes de l'office | Très proche de Sacy, modifiée | Libre a priori |
| Glaire (m. 1879) | Bible | Notes de Vigouroux à exclure | Libre a priori |
| Guéranger (m. 1875) et Fromage (m. 1916) | Propres, hymnes | Date de Fromage : une seule source, un blog ; autres continuateurs non vérifiés | Libre a priori, à contrôler |
| Van Caloen (m. 1932), *Missel des fidèles*, 1882 | Propres | Compile aussi Guéranger et Carrières ; ordinaire non littéral | Libre a priori, à contrôler |
| Crampon (m. 1894) | Nouveau Testament | Révisions 1904, 1923, 1939 et passage au « vous » à attribuer | À clarifier |
| Labergerie 1934 | Office | Hugueny (m. 1942), collaborateur principal l'abbé Obert, décès inconnu ; psaumes selon l'hébreu | En attente |
| Labergerie 1956 | Office | Libre le 1er janvier 2027 **si** œuvre collective ; aucune numérisation trouvée | En attente |
| Sancta Missa | Ordinaire | Conditions non vérifiées | À remplacer |
| Introibo.fr | Hymnes | Aucune licence trouvée, site réduit à un répertoire | À remplacer |
| Martyrologe français | Martyrologe | Source non identifiée | Ne pas publier |
| Barroux | Propres | « l'œuvre et la propriété » de l'abbaye, selon les crédits | Accord écrit |
| Dom Lefebvre (m. 1966) | Missel | Protégé jusqu'à fin 2036 s'il est l'auteur (déduit, à vérifier) | À étudier |
| Feder | Missel | À traiter comme protégé (non revérifié) | Accord nécessaire |
| AELF | Lectures entendues à la messe | Protégé, lectionnaire actuel (non revérifié) | Option plus tard |
| Nouvelle traduction | Trous, fêtes récentes | Depuis le latin, sans paraphraser, puis relue | Contrôle maximal |

« Libre a priori » n'est pas une preuve : chaque verdict doit être établi, fichier numérique compris,
avant de passer une fiche en `libre`.

## Ajouter une source

1. Demander l'accord du propriétaire : source, taille, licence. Rien n'est téléchargé avant.
2. Écrire `content/sources/<id>.json` avec tous les champs. Mettre `a_clarifier` tant que la preuve manque.
3. Pour un média : l'ajouter à `content/sources/actifs.json`, avec son statut et son SHA-256
   (`Get-FileHash <fichier>` dans PowerShell, en minuscules ; `sha256sum` dans Git Bash).
4. Lancer `npm run verifier-droits`.
5. Mettre à jour ce document et `THIRD_PARTY_LICENSES.md`.

Voir aussi [contribuer.md](contribuer.md), « Proposer ou relire un texte ».

## Mentions

Textes latins, calendriers et algorithme des conditions de rubriques : Divinum Officium, licence MIT.

> MIT License — Copyright (c) 2026 Divinum Officium
>
> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
> documentation files (the "Software"), to deal in the Software without restriction, including without limitation
> the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and
> to permit persons to whom the Software is furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all copies or substantial portions of
> the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO
> THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
> TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

Images provisoires de l'app : modèle Expo, licence MIT, avis complet dans `apps/mobile/ASSETS.md`.
