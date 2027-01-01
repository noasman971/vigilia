# Écouter

Lecture à voix haute d'un texte affiché, par la voix du téléphone. Code : `apps/mobile/src/listening/`, et `src/device/speech-port.ts`, seul fichier qui touche
`expo-speech` (SDK 58, licence MIT, aucune autre dépendance). Aucun fichier de son, aucun service, aucune demande au réseau par l'app.

## Ce qui s'écoute

| Page | Ce qui se lit | La phrase marquée |
|---|---|---|
| Chapitre d'un livre | Ses phrases, titres du texte compris | La phrase qu'on touche pour surligner (`src/books/sentences.ts`) |
| Chapitre de la Bible | Ses versets, dans la première Bible si deux sont ouvertes | Le verset |
| Évangile du jour | Son français, s'il est montré : l'annonce, puis le texte | La phrase |
| Lectio, « Lire » | Tout le passage, d'un chapitre à l'autre | Le verset |
| Lectio, « Méditer » | Les versets gardés, puis les trois questions | La phrase, ou la question |
| Une prière, l'Angélus, la prière du matin et du soir | Son français, s'il est montré ; sinon son latin | La phrase |

- **Ce qui est lu est le texte montré.** Ne se disent pas : les numéros de versets et d'alinéas, les marques d'italique `⟦ ⟧`, les signes (℣, ℟, ✠, `*`), les
  rubriques, et les phrases de Vigilia (`missing`). Le titre du chapitre, en haut de la page, ne se lit pas non plus.
- **Le latin** : un bouton seulement si le téléphone a une voix latine. Une voix française n'en lit jamais. Une prière sans français se tait parmi des prières
  françaises. Le latin de l'évangile du jour ne se lit pas : il est mêlé de rubriques et de signes de croix. Les prières du catalogue, en latin seul, non plus.
- **Un chapitre ne se coupe en phrases qu'à la première écoute** (`listened-chapter.ts`) : l'ouvrir n'attend pas. Le bouton « Écouter », lui, ne demande que de
  savoir s'il y a quelque chose à lire (`hasUnits`).
- Une phrase part à la fois : Android refuse plus de 4 000 signes. Au-delà de 3 000, une phrase se coupe après une ponctuation, et garde sa marque.

## Ce que font les commandes

- **Écouter** : dans un livre et dans la Bible, à partir de ce qui est en haut de l'écran ; ailleurs, du début.
- **Pause** : sur iPhone, au milieu de la phrase. Android ne sait pas mettre une voix en pause : elle s'arrête, et la phrase se redit.
- **Vitesse**, de 0,8 à 1,5 : la phrase en cours se redit à la nouvelle vitesse. 1 est la vitesse ordinaire du téléphone ; chaque
  téléphone a son échelle, et 1,5 peut y être plus, ou moins, qu'une fois et demie.
- **Fin du chapitre** : le suivant s'ouvre et se lit, d'un livre de la Bible à l'autre aussi. Un réglage arrête la voix là.
- **Une seule lecture à la fois** : un seul lecteur pour toute l'app (`device-player.ts`). Quitter la page l'arrête.
- **La page suit** la phrase lue tant que la personne ne la fait pas défiler ; une commande la ramène. Dans un livre, la place gardée avance avec la voix.
- **L'écran reste allumé** pendant l'écoute, même si « Garder l'écran allumé » est sur « Non ».

## Appel, écran verrouillé, mode silencieux

- **Écran verrouillé, appel en plein écran, autre app** : l'app met la voix en pause et garde la phrase. Elle n'a pas demandé à parler en arrière-plan. « Reprendre »
  redit la phrase.
- **Voix coupée sans que le téléphone le dise** : si une phrase n'est toujours pas finie bien après le temps de la lire, l'app passe en pause
  (`sentence-voice.ts`).
- **Mode silencieux** : l'app laisse le son à la session du système (`useApplicationAudioSession: false`). Ce qu'un iPhone en silencieux fait alors **n'est pas
  vérifié**.

## Quelle voix

`voices.ts` choisit, parmi les voix que le téléphone annonce :

1. dans la langue du texte seulement ;
2. jamais une voix dont le nom dit qu'elle est en ligne (« network », « online ») ;
3. d'abord celles dont le nom dit qu'elles sont dans le téléphone (« local », Android), puis les voix naturelles avant les voix mécaniques, le français de France,
   et la meilleure qualité.

**iPhone** : `AVSpeechSynthesisVoice.speechVoices()` ne rend que des voix installées. **Android** : `getVoices` les rend toutes, en ligne et pas encore installées
comprises, et `expo-speech` 58.0.4 ne transmet ni `isNetworkConnectionRequired` ni la marque « pas installée ». On ne peut donc pas le savoir à coup sûr :
[vie-privee.md](vie-privee.md), « Écoute ». Aucune voix française trouvée : l'app dit comment en installer une.

## Avec VoiceOver ou TalkBack

- Après chaque commande, la voix attend 1,2 seconde : le lecteur d'écran a le temps de dire le bouton.
- La pause arrête la phrase, qui se redit : reprise au milieu, elle couvrirait le nom du bouton.
- L'app n'annonce rien pendant l'écoute, pas même le chapitre suivant, et ne fait pas défiler la page.
- Limite : si la personne parcourt l'écran pendant la lecture, les deux voix se couvrent. L'app ne peut pas le savoir.

## Vérifié, et pas vérifié

- **Tests** : le lecteur, le choix de la voix, les phrases, le suivi (`test/listening/`) ; les écrans avec une voix simulée (`test-ui/listening-*.test.tsx`,
  `gospel.test.tsx`) ; le port sur une fausse bibliothèque (`speech-port.test.ts`).
- **Aperçu dans un navigateur**, avec une fausse voix : clair, sombre, « Église », texte à 200 %.
- **Jamais essayé** : une vraie voix, un vrai téléphone, un appel, l'écran verrouillé, le mode silencieux, VoiceOver, TalkBack.
