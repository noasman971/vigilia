# @vigilia/chant-engraver

Convertit une partition grégorienne écrite en GABC en image SVG, à la construction. Décision et comparaison des
outils : [ADR 0010](../../docs/decisions/0010-partitions-du-gabc-au-svg.md).

**Aucun chant n'est dans ce paquet.** Les tests se servent d'une gamme écrite pour eux
(`test/support/test-scale.ts`), qui n'est pas un chant et ne doit jamais être livrée.

## Commande

Un SVG par partition et par largeur, nommé `<partition>-<largeur>.svg` :

```
npm start -w @vigilia/chant-engraver -- partition.gabc --font police.ttf --font-family EBGaramond_400Regular \
  --lyric-size 17 --width 320 --width 600 --output content/build/partitions
```

Les chemins partent du dossier où la commande est lancée. Codes : 0, 1 (partition ou police refusée, rien n'est
écrit), 2 (commande mal écrite).

`--font` est la police que l'app ou le site affiche, et `--font-family` le nom sous lequel il la charge : les
syllabes sont placées avec ses largeurs. Pour agrandir les notes, construire plus étroit et agrandir l'image.

## Dans le code

```ts
const fontMetrics = readFontMetrics(readFileSync('police.ttf'));
const { svg } = engraveScore(gabc, { width: 320, fontMetrics, fontFamily: 'EBGaramond', lyricSize: 17 });
```

## Étapes

| Fichier | Rôle |
|---|---|
| `gabc-reader.ts` | Lit et contrôle la partition ; refuse une faute ou un signe inconnu, ne corrige rien |
| `font-metrics.ts` | Lit la largeur des lettres dans la police (table Unicode au format 4) |
| `score-layout.ts` | Seul fichier qui appelle exsurge : mise en lignes et dessin |
| `svg-writer.ts` | Écrit un SVG simple, sans feuille de style ni couleur figée |
| `engrave-score.ts` | Enchaîne le tout, puis compare notes et texte à la partition |

## Ce qui est pris en charge

- En-tête : `name` (obligatoire, lu par un lecteur d'écran) et `annotation` (au-dessus de l'initiale). Les
  autres champs sont ignorés.
- Clés de do et de fa, bémol compris ; altérations ; barres ; guidons ; fins de ligne.
- Notes `a` à `m` : point, épisèmes, liquescences, quilisma, oriscus, strophes, virgas, losanges, notes creuses.
- Texte : `<i>`, `*`, et tout caractère présent dans la police.

Refusé pour l'instant : `<sp>`, `<b>`, `<sc>`, `<v>`, `{}`, crochets, neumes anciens (`|`). Pour ajouter un signe :
l'essayer avec exsurge, vérifier le dessin à l'œil, l'ajouter à la liste de `gabc-reader.ts` avec un test.
