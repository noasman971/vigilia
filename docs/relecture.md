# Relire le français

Aucun texte français n'est validé sans une personne qui l'a comparé au latin. Cet outil sert à cela. Il s'ouvre dans le navigateur, sur
l'ordinateur seulement : rien n'est envoyé ailleurs.

## Guide du relecteur

**Avant la première fois**, une personne du projet installe le dépôt (`npm ci`, puis `npm run contenu`).

**Pour apprendre**, dans un terminal ouvert dans le dossier du projet :

```bash
npm run relecture -- exemple
```

La page s'ouvre seule. Sinon, copiez dans le navigateur l'adresse écrite dans le terminal. L'exemple ne contient que des phrases inventées.

1. **Écrivez votre nom**, en haut à droite. Chaque relecture est signée et datée.
2. **Comparez** le français, à droite, au latin, à gauche. La source du français est en dessous.
3. **Décidez** :

| Vous voulez | Bouton | Touche |
|---|---|---|
| Garder le français tel quel | Accepter | `A` |
| Le changer | Corriger | `C` |
| Enregistrer votre correction | Enregistrer la correction | `Ctrl` ou `Cmd` + `Entrée` |
| Renoncer à votre correction | Abandonner | `Échap` |
| Passer à un autre texte, sans décider | Suivant, Précédent | `→`, `←` |
| Revenir sur une décision | Annuler la relecture | |

Après une décision, le texte suivant s'ouvre seul. À gauche, la liste montre ce qui reste ; « Montrer » donne aussi les textes déjà relus.

**Pour arrêter** : fermez la page, puis `Ctrl` + `C` dans le terminal. Tout est déjà enregistré. La prochaine fois, l'outil reprend où vous étiez.

**Bon à savoir**

- **« Français absent »** : il n'y a rien à relire, et l'outil n'écrit rien à la place.
- **« À relire » de nouveau** : le latin ou le français a changé depuis votre relecture. L'ancienne reste montrée au-dessus du texte.
- **En rouge, `$Per Dominum` ou `&Gloria`** : une prière commune, que la base range à part. Elle ne se relit pas ici.
- **Une correction garde toujours le texte d'origine**, montré au-dessus d'elle.
- Le lien de la source ouvre un site : c'est le seul moment où le navigateur sort de l'ordinateur, et seulement si vous le touchez.

## Préparer une série

Une série est un dossier de `content/private/relecture/`, que Git ignore :

| Fichier | Contenu | Qui l'écrit |
|---|---|---|
| `<nom>/textes.json` | Les textes à relire | La personne qui prépare la série |
| `<nom>/relectures.json` | Toutes les décisions | L'outil |
| `<nom>/reprise.json` | Le dernier texte ouvert | L'outil |

`<nom>` s'écrit en minuscules, chiffres et tirets. Puis : `npm run relecture -- <nom>`. S'il n'y a qu'une série, son nom est inutile.

```json
{
  "title": "Titre de la série",
  "sourceId": "nom-de-la-fiche",
  "texts": [
    {
      "domain": "missa",
      "file": "Tempora/Adv1-0",
      "section": "Oratio",
      "title": "Collecte",
      "page": "12",
      "french": "[Remplissage] Une phrase inventée."
    },
    { "domain": "missa", "file": "Tempora/Adv1-0", "section": "Graduale", "french": null }
  ]
}
```

- `sourceId` : fiche de droits, `content/sources/<id>.json`. Sans elle, la série ne s'ouvre pas.
- `domain`, `file`, `section` : place du latin dans la base publique ([modele-de-donnees.md](modele-de-donnees.md)). `condition` : la variante, s'il y en a une.
- `french` : le français, tel quel. `null` s'il est absent.
- `title` et `page` sont facultatifs.

Un champ inconnu, un texte présent deux fois ou un français oublié arrêtent l'ouverture, avec le nom de ce qui ne va pas.

## Le fichier des relectures

```json
{
  "version": 1,
  "reviews": [
    {
      "domain": "missa",
      "file": "Tempora/Adv1-0",
      "section": "Oratio",
      "condition": "",
      "decision": "corrected",
      "reviewer": "Nom du relecteur",
      "reviewedOn": "2026-12-29",
      "latinFingerprint": "sha256:…",
      "french": "Français lu, tel que la série le donnait",
      "corrected": "Français corrigé"
    }
  ]
}
```

- `decision` : `accepted`, `corrected` (avec `corrected`), ou `withdrawn` (décision annulée).
- **Rien ne s'efface.** Chaque décision s'ajoute, et la dernière vaut.
- **Une relecture ne vaut que pour ce que la personne a lu.** Le latin est reconnu à son empreinte, le français à son texte entier. S'ils
  changent, fût-ce d'un signe, le texte est à relire.
- Un fichier abîmé arrête l'outil, qui n'y touche pas. L'écriture se fait à côté, puis remplace le fichier d'un coup.

## Ce que l'outil ne fait pas encore

- **Mettre les relectures dans la base.** Elle a déjà les colonnes `reviewer` et `reviewed_on`. À faire quand la source du français sera choisie.
- **Relire une partie d'un texte.** Une entrée couvre une section entière. Le français de la messe déjà dans l'app est rangé par morceaux : le
  relire ici demande d'abord de le ranger en série.

## Essais (29 décembre 2026)

- **Vérifié** dans le navigateur, sur un Mac : relire au clavier, corriger, passer, revenir, fermer et reprendre, texte changé après relecture,
  français absent, thèmes clair et sombre, 200 % (fenêtre de 640 points).
- **Mesuré** sur une série inventée de 3 300 textes : ouverture 0,1 s, passage d'un texte à l'autre 60 à 80 ms, enregistrement 7 à 15 ms.
- **Pas testé** : Windows, Linux, Safari, Firefox, lecteur d'écran.
