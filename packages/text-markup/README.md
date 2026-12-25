# @vigilia/text-markup

Des textes de la base, avec leurs marques (« v. », « $Per Dominum », « ~ »…), aux blocs à afficher.
Pur : aucune dépendance, aucune I/O, ni Node, ni date. Sert à l'app, au site et à la CLI.

Les règles ont été lues dans Divinum Officium (`missa/ordo.pl`, `horas/horas.pl`, `horas/webdia.pl`) ;
le code est écrit pour Vigilia.

## Ce qu'il garantit

- **Rien ne se perd** : chaque pièce garde son `raw`. `rawOf(parseMarkup(texte, contexte)) === texte`, au
  caractère près. Une marque ôtée reste une pièce (`kind: 'mark'`), que le rendu saute.
- **Aucun mot n'est changé** : ni coquille corrigée, ni orthographe, ni ponctuation. Seules
  substitutions : une entité (`&#509;` donne « ǽ »), un saut de ligne joint par « ~ » (une espace), « § »
  (« † »), les parenthèses d'un numéro de verset, les crochets d'une voyelle muette. À l'office, `showOfficeSigns` y
  ajoute les signes que Divinum Officium change à l'affichage (« Signes de l'office ») ; `raw` garde la base.
- **Une forme inconnue reste visible**, en texte.

## Emploi

| Export | Rôle |
|---|---|
| `parseMarkup(source, context)` | Texte vers blocs. Une ligne donne un bloc ; « ~ » en joint plusieurs |
| `resolveTokens(blocks, resolve, context)` | Remplace les jetons par leur texte. `resolve(token)` rend une chaîne (lue comme l'Ordo), `{ source, context }` (un propre), une chaîne vide (rien ce jour-là) ou `null` (texte absent : bloc `missing`). Profondeur : 5 |
| `groupBlocks(blocks)` | Groupes pour l'écran : une rubrique avec ce qu'elle commande, les lignes d'une strophe ensemble |
| `showOfficeSigns(blocks)` | Blocs de l'office tels qu'ils se montrent (« Signes de l'office ») |
| `spokenTextOf(block, names)` | Phrase pour le lecteur d'écran (« Prêtre : Dóminus vobíscum. ») |
| `textOf(block, names)`, `readPieceText(piece, names)` | Texte montré, « N. » remplacé par le nom donné |
| `rawOf(blocks)` | Texte reçu |
| `splitInline(source, options)` | Une ligne sans préfixe vers ses pièces |
| `PrayerNames` | `{ pope?, bishop? }` : noms à dire à la place de « N. », déjà à la bonne forme latine. Rien n'est décliné |
| `INLINE_RUBRIC` | `<<…>>`, rubrique au milieu d'un propre : convention du moteur |
| `MISSING_TEXT_WORDS`, `isCrossedWord(left, right)`, `MAX_TOKEN_DEPTH` | « Texte absent » ; vrai si une croix coupe un mot de la liste ; 5 |

Types : `Block` (`kind`, `pieces`, `line`, `lineCount`…), `Piece`, `BlockKind`, `BlockGroup`,
`MarkupContext`, `TokenResolver`, `ResolvedText`. Détail : TSDoc de `src/markup-types.ts`.

Contexte, que seul l'appelant connaît :

| Texte | `domain` | `parentheses` |
|---|---|---|
| Dix sections de `composeMass` | `missa` | `said` |
| `prelude`, `postMissam`, Ordo, préfaces | `missa` | `rubric` |
| Psaumes | `horas` | `rubric` |
| Reste de l'office | `horas` | celui que le moteur donne avec chaque texte (`HourTextPiece.parentheses`) |

Se tromper de sens cache du texte prié : « (quod interpretátur Missus) », dit dans un Évangile, deviendrait
une rubrique. `section` (« Prefatio », « Oratio », « Lectio »…) nomme les titres de préface, les mémoires, et à
l'office l'ouvrage d'où vient une leçon (« !Homilia 8 in Evangelia »).

## Signes de l'office

`showOfficeSigns`, à appeler après `resolveTokens`, suit Divinum Officium (`horas.pl` l. 139, `horasscripts.pl`
l. 398-424). Seul le `text` d'une pièce change.

| Dans la base | Montré |
|---|---|
| « 4:3a », « (8b) » | « 4:3 », « 8 » : la lettre d'un demi-verset tombe |
| « ‡ » dans un verset | « † » |
| « /:‡:/ », marque de reprise du moteur | « ‡ » (pièce `resumption`) ; jamais dite par le lecteur d'écran |
| Antienne qui finit par une lettre | Un point final, avant la marque de reprise |

## Exemple

```ts
import { parseMarkup, resolveTokens, spokenTextOf, textOf } from '@vigilia/text-markup';

const context = { domain: 'missa', parentheses: 'rubric' } as const;
const texts = new Map([['Dominus vobiscum', 'V. Dóminus vobíscum.\nR. Et cum spíritu tuo.']]);
const blocks = resolveTokens(
  parseMarkup('$Dominus vobiscum\n$Inconnu', context),
  ({ name }) => texts.get(name) ?? null,
  context,
);
blocks.map((block) => [block.kind, textOf(block), spokenTextOf(block)]);
// ['versicle', 'Dóminus vobíscum.', 'Verset : Dóminus vobíscum.']
// ['response', 'Et cum spíritu tuo.', 'Répons : Et cum spíritu tuo.']
// ['missing', '', 'Texte absent']
```

Dans l'app : `apps/mobile/src/screens/mass/mass-passages.ts` (une partie de la messe),
`apps/mobile/src/screens/office/hour-passages.ts` (une partie d'une heure) et
`apps/mobile/src/liturgy/preface-title.ts` (le titre d'une préface).

## Lecteur d'écran

- Mots dits : Verset, Répons, Prêtre, Servant, Diacre, Tous, Antienne, Rubrique, Texte, « signe de croix ». `C.`,
  `P.`, `A.`, `Ps.`, `Benedictio.`, `Absolutio.` et les voix de la Passion se disent tels que le livre les écrit.
- Une rubrique s'annonce : rien d'autre ne la distingue de la prière à l'oreille. Seule, un mot devant (« Rubrique :
  Jungit manus. ») ; au milieu d'un texte, un mot à chaque bout (« Rubrique : Accipit Hostiam. Texte : accépit
  panem… »). Les morceaux d'une même rubrique n'en font qu'une. Une variante au choix (« (vel meis) ») se prie : elle
  ne s'annonce pas.
- Une croix qui coupe un mot (« bene ✠ díctam ») se dit avant le mot entier, si la jointure est dans la
  liste relevée dans la base ; sinon elle reste à sa place (« Hóstiam ✠ puram »).

## Tests

`npm test -w @vigilia/text-markup` : sans base. Avec la base :
`packages/liturgy-cli/test-content/text-markup.test.ts` (propres de 2026, Ordo, puis toute la base latine).

## Limites

Office : les marques de l'invitatoire (`=`, `^`) et le HTML de `Psalterium/Benedictions` se verraient si on lisait la base
seule. Le moteur les ôte ; `apps/mobile/test-content/screens/office/` le vérifie sur les huit heures.
