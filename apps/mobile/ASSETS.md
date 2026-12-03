# Images de l'app mobile

L'app garde trois images, les seules exigées par `app.json`. Elles sont **provisoires**.

| Fichier | Rôle | Dimensions | SHA-256 |
|---|---|---|---|
| `assets/images/icon.png` | Icône de l'app (iOS, et Android sans icône adaptative) | 1024 × 1024 | `7a667804bb80a6a424a5daf18a2599c4f32237cf06fe78fc0de45dbb09e0eccf` |
| `assets/images/android-icon-foreground.png` | Premier plan de l'icône adaptative Android | 512 × 512 | `9e3d0315a33c6799de601dd34cd8bf8cc3a8d16f3bf75592baec2ceb7240b391` |
| `assets/images/splash-icon.png` | Image de l'écran de démarrage (plugin `expo-splash-screen`) | 228 × 213 | `27b060a757a29038c9618586baa0ba3894dbe60d084c6059df497ff429c2d92f` |

## Origine

- Modèle officiel Expo `expo-template-default`, version **58.0.37** (étiquette npm `sdk-58`).
- Création : `npx create-expo-app@5.0.0 mobile --template default@sdk-58 --no-install --no-agents-md`
  (create-expo 5.1.10), le 3 décembre 2026.
- Archive npm : `https://registry.npmjs.org/expo-template-default/-/expo-template-default-58.0.37.tgz`.
  Son SHA-1 (`b2b85c60d17067e647456c8778942d4885d8a697`) est égal au `dist.shasum` publié sur npm.
- Les trois fichiers sont repris **sans modification** : leurs SHA-256 sont identiques à ceux de l'archive.

## Licence

- `npm view expo-template-default@58.0.37 license` répond `0BSD`.
- Mais l'archive contient un fichier `LICENSE` en **MIT** : « Copyright (c) 2015-present 650 Industries, Inc.
  (aka Expo) ».
- On applique la plus exigeante des deux, la MIT : son avis est reproduit en bas de ce fichier.

## Marque : à remplacer avant publication

- Ces images montrent le **logo d'Expo**. La licence couvre le droit d'auteur, pas la marque.
- Elles seront remplacées par une identité originale (phase 3), et en tout cas avant toute publication.
- `app.json` garde aussi les couleurs du modèle : fond de l'icône adaptative `#E6F4FE`, fond de l'écran
  de démarrage `#208AEF`. Elles sont provisoires, elles aussi.

## Images du modèle retirées

- `assets/expo.icon/` : icône iOS au format Icon Composer. `icon.png` suffit.
- `android-icon-background.png` et `android-icon-monochrome.png` : une couleur de fond suffit, et l'icône
  monochrome (thèmes d'Android 13) est facultative.
- `favicon.png` : l'app n'a pas de version web.
- Images des écrans d'exemple : logos Expo et React, icônes d'onglets, capture du tutoriel web.

Aucune image n'a été créée ni téléchargée en dehors du modèle.

## Avis de licence MIT du modèle Expo

```
The MIT License (MIT)

Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
