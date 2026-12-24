# Médias de l'app mobile

Chaque fichier a sa ligne dans `content/sources/assets.json` (origine, licence, SHA-256), contrôlée par
`npm run verifier-droits`.

# Polices

| Fichier | Rôle | SHA-256 |
|---|---|---|
| `assets/fonts/Cormorant_500Medium.ttf` | Lettrines | `a7a0020882346bb68c661b4f2174049c2bf0bf31514d2cc6691575a0c4a217ce` |
| `assets/fonts/Cormorant_600SemiBold.ttf` | Titres | `dbcded15dd9192ae6af1040f644ea969856540f43d58a15e0e7a6cfcdb16bb99` |
| `assets/fonts/Cormorant_700Bold.ttf` | Titres, « Texte en gras » du téléphone | `28c03542210bb543d301320b49ce3d75436db9dab08f72c3e0b7c6dbce66045a` |
| `assets/fonts/EBGaramond_400Regular.ttf` | Texte, petites capitales, ℣ et ℟ | `d5baed6e48bf4c99a770e6edc86ddaf67942bb1850491ed54f94d5c2c213531e` |
| `assets/fonts/EBGaramond_400Regular_Italic.ttf` | Rubriques, références | `228da33df456ec4e0a149f33cfc2264d5bd500bdfcf55ee36710ca8df923cbd6` |
| `assets/fonts/EBGaramond_500Medium.ttf` | Consécration, « N. » | `fa216955996d7490192e361eced78f5e3b50ae1742c5441bb635672f1600541a` |
| `assets/fonts/EBGaramond_600SemiBold.ttf` | Astérisque, première lettre en très grand texte | `32638f825bcb55d6940914fa0c3facdc81ce50d7761463efc46f3b7d1baf619d` |
| `assets/fonts/VigiliaSignes-Regular.ttf` | La croix ✠, absente d'EB Garamond | `051693bc70691f1f4a874496cc4a20dcd50b90925ba1130b8347d26508019569` |

## Origine et licence

- **Cormorant** : paquet npm `@expo-google-fonts/cormorant` 0.4.2. **EB Garamond** : paquet npm
  `@expo-google-fonts/eb-garamond` 0.4.3. Fichiers repris **sans modification** : leurs SHA-256 sont ceux
  des archives npm.
- Licence des deux : SIL Open Font License 1.1. Elle demande de joindre son texte et l'avis de droit
  d'auteur : `assets/fonts/OFL-cormorant.txt` et `assets/fonts/OFL-eb-garamond.txt`. Une police sous OFL ne
  se vend pas seule ; l'app, gratuite ou non, peut l'embarquer.
- **Vigilia Signes** : dessin original du projet, sous la licence du code (MPL-2.0). Aucune police n'a servi
  de source.

## Fichiers produits par un script

Depuis `apps/mobile` ; `--check` compare sans écrire (code 1 si le fichier versionné diffère).

- `node scripts/build-signs-font.mjs` écrit `VigiliaSignes-Regular.ttf`.
- `node scripts/build-font-metrics.mjs` lit les polices et écrit `src/prayer-text/font-metrics.generated.ts` :
  chasses et boîtes des capitales, qui servent à couper les lignes à côté d'une lettrine. À relancer si une
  police change, ou si un texte apporte un caractère nouveau (`test-content/prayer-text` le signale).

# Images

Trois images, les seules exigées par `app.json` : la lampe sur son fil, motif de tous les écrans.

| Fichier | Rôle | Dimensions | SHA-256 |
|---|---|---|---|
| `assets/images/icon.png` | Icône de l'app (iOS, et Android sans icône adaptative) | 1024 × 1024 | `9543ce7ff783e5232d3640990436cb9ffb2c4c010570f76016b952e681f25b38` |
| `assets/images/android-icon-foreground.png` | Premier plan de l'icône adaptative Android | 512 × 512 | `13046d1c9de22dc770b0de629b74ac65922f718e3f4625a1c9604645f491644e` |
| `assets/images/splash-icon.png` | Écran de démarrage (greffon `expo-splash-screen`) | 480 × 480 | `a5566d1fb9630a08dc39efab85423b708c155f5c764ff4469204fc606108882f` |

- **Dessin original du projet**, sous la licence du code (MPL-2.0). Aucune image n'a servi de source.
- `node scripts/build-images.mjs` les écrit, pixel par pixel, sans dépendance. Après un changement de dessin :
  mettre à jour les SHA-256 ici et dans `content/sources/assets.json`. Une autre version de Node peut compresser
  autrement : les pixels restent les mêmes, l'empreinte change.
- Fond de l'icône Android et de l'écran de démarrage : `#060301`, le noir chaud du thème Église.

Les images du modèle d'Expo (logo d'Expo) ont été retirées le 23 décembre 2026.
