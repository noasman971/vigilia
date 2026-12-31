# Étude : la bibliothèque

Étude pour la phase 8, écrite le 24 décembre 2026. Aucun code, aucun texte de livre. Trois questions pour le
propriétaire à la fin. Elle suit `docs/etudes/bible.md` : mêmes marques (**lu**, **mesuré**, **supposé**,
**pas trouvé**, **pas testé**), même cadre de droits. Ce n'est pas un avis juridique.

## En bref

1. **La liste des livres n'est pas fixée.** Celle-ci est une liste de travail : des livres connus, dont j'ai
   contrôlé les droits. Le choix des livres est une question d'Église : il revient au propriétaire.
2. **Quatre livres sont prêts du côté des droits**, en français, sur Wikisource, relus face au livre
   imprimé (**lu**), le plus souvent par une seule personne.
3. Wikisource est sous **CC BY-SA 4.0** : mêmes conditions que la néo-Crampon. Il faut citer, garder la licence et
   mettre ces livres dans leur propre fichier.
4. Un livre se lit autrement qu'une Bible : ni versets, ni numérotation à accorder. L'écran est plus simple.

**Depuis** (29 décembre 2026) : l'*Imitation* est lisible dans l'app, et les quatre livres sont accordés par le propriétaire (issue 28). Format, commande
et fautes de la transcription : [livres.md](../livres.md).

## Les livres étudiés

La spécification ne demande qu'une chose : « seulement des éditions et traductions aux droits établis »
(section 6). « App » et « dépôt » ont ici toujours le même statut proposé. Aucun texte ne serait versionné.

« Validé » : la fiche du livre sur Wikisource le dit (**lu**). « À corriger » : ce travail n'est pas fini.

**Corrigé le 29 décembre 2026.** Cette étude disait que deux relecteurs avaient comparé chaque page d'un livre validé au fac-similé. C'est faux :
l'état des pages, lu une à une, dit le plus souvent une seule relecture. *Imitation* : 285 pages relues une fois, 61 deux fois.
*Introduction à la vie dévote* : 405 et 1. *Combat spirituel* : 371 et 0. *Traité de la vraie dévotion* : 236 et 1. Des fautes de copie y
restent sans doute ; celles de l'*Imitation* sont listées dans [livres.md](../livres.md).

| Livre | Auteur, traducteur | Édition | État | Statut proposé |
|---|---|---|---|---|
| *L'Imitation de Jésus-Christ* [1] | Thomas a Kempis ; trad. Lamennais (1782-1854) | Bonne Presse, 1890 | Validé | `licence_ouverte` |
| *Introduction à la vie dévote* [2] | Saint François de Sales (mort en 1622) ; éd. F. Boulenger (1877-1935) | 1909 | Validé | `licence_ouverte` |
| *Traité de la vraie dévotion à la Sainte Vierge* [3] | Saint Louis-Marie Grignion de Montfort (1673-1716) | Gaume, 1859 | Validé | `licence_ouverte` |
| *Le Combat spirituel* [4] | Laurent Scupoli ; trad. J. Brignon (1620-1712) | 1703 | Validé | `licence_ouverte` |
| *Catéchisme du concile de Trente* [5] | Trad. E. Marbeau (1845-1921) | Desclée, 1905 | À corriger | `a_clarifier` |
| *Histoire d'une âme* [6] | Sainte Thérèse de l'Enfant-Jésus (1873-1897) | 1912 | À corriger | `a_clarifier` |
| *Les Confessions* [7] | Saint Augustin ; éd. Poujoulat et Raulx | Guérin, 1864 | À corriger ; l'app a une autre copie (plus bas) | `a_clarifier` |
| *Exercices spirituels* [8] | Saint Ignace de Loyola ; trad. A. Vatier | Anvers, 1673 | À corriger | `a_clarifier` |
| *De imitatione Christi*, latin [9] | Thomas a Kempis | **Pas trouvé** | Pas indiqué | `a_clarifier` |
| Catéchisme de saint Pie X, français | — | — | **Pas trouvé** | — |
| *Somme de théologie*, latin | Saint Thomas | Corpus Thomisticum | — | `autorisation_requise` |

Preuves : les dates des auteurs viennent d'IdRef [10], sauf celles de saint François de Sales et de sainte Thérèse
(connues, non contrôlées). La licence vient du pied de page de Wikisource. Tailles : le site ne donne pas celle
d'un livre entier (**pas trouvé**). À titre d'exemple, le premier livre de l'*Imitation* en latin fait 58 Ko
(**mesuré**) : un livre pèse sans doute moins de 1 Mo (**supposé**).

Réserves :

- **Imitation** : l'édition de 1890 a un éditeur, M. Pagès, dont la date de mort n'est pas trouvée. Ne prendre que
  la traduction de Lamennais, sans préface ni notes nouvelles.
- **Combat spirituel** : français de 1703. À montrer tel quel, sans moderniser.
- **Catéchisme de Trente** : d'autres personnes ont pu aider à la traduction. À lire dans l'avant-propos.
- **Histoire d'une âme** : le texte de 1912 fut préparé par le carmel de Lisieux. Mère Agnès de Jésus est morte en
  1951 [10]. Si elle compte comme coauteur, la protection s'est finie le 31 décembre 2021 (calcul).
- **Imitation en latin** : la page de discussion renvoie à The Latin Library, sans nommer d'édition [9].
- **Confessions** : la fiche ne nomme pas le traducteur. L'app prend une autre édition, traduite par Louis Moreau.
- **Somme** : même obstacle que les commentaires de la Bible (`docs/etudes/bible.md`).

## Seize œuvres des Pères de l'Église

Ajouté le 30 décembre 2026. Dossier réuni par un collaborateur, avec les sources de chaque texte ; rien de ce dossier n'entre dans Git. Dates des
traducteurs : celles du dossier, contrôlées une à une dans la fiche de chaque livre quand il entre dans l'app. Un livre par PR, dans l'ordre des lots.
Tailles : le texte seul, d'après le dossier.

| Lot | Œuvre | Traduction, édition | Source du texte | Texte | Statut proposé |
|---|---|---|---|---|---|
| 1 | Clément de Rome, *Épître aux Corinthiens* | Genoude (1792-1849), 1837 | Wikisource | 0,07 Mo | `licence_ouverte` ; **dans l'app** ([livres.md](../livres.md)) |
| 1 | Ignace d'Antioche, sept lettres | Genoude, 1837 | Wikisource | 0,08 Mo | `licence_ouverte` ; **dans l'app** |
| 1 | Cyprien, *De l'unité de l'Église* | Genoude, 1842 | Wikisource | 0,05 Mo | `licence_ouverte` ; **dans l'app** |
| 1 | Justin, les deux *Apologies* | Genoude, 1837 | Wikisource | 0,16 Mo | `licence_ouverte` ; **dans l'app** |
| 2 | Athanase, *Vie de saint Antoine* | Arnauld d'Andilly (1589-1674), éd. 1733, langue rajeunie par un inconnu | Fribourg | 0,16 Mo | `a_clarifier` ; **dans l'app d'essai** |
| 2 | Justin, *Dialogue avec Tryphon* | Genoude, 1838 | Wikisource | 0,42 Mo | `licence_ouverte` ; **dans l'app** |
| 2 | Basile, *Hexaéméron*, neuf homélies | Auger (1734-1792), éd. 1827 | Fribourg | 0,27 Mo | `libre` ; **dans l'app** |
| 2 | Augustin, *Les Confessions* | Moreau (1807-1881), éd. 1914 | Transcription de Laurent Vogel ([livres.md](../livres.md)) | 0,67 Mo | `libre` ; **dans l'app** |
| 3 | Irénée, *Contre les hérésies* | Genoude, 1838 | Wikisource | 1,37 Mo | `licence_ouverte` ; **dans l'app** |
| 3 | Augustin, *La Cité de Dieu* | Saisset (1814-1863), 1869 | Wikisource (livres I à XI) et Fribourg (XII à XXII) | 2,60 Mo | `licence_ouverte` ; **dans l'app** |
| 4 | Jean Chrysostome, *Du sacerdoce* | Jean-Baptiste Jeannin (mort introuvable), 1863 | Fribourg | 0,28 Mo | `a_clarifier` ; **dans l'app d'essai** |
| 4 | Jean Chrysostome, *Homélies sur Matthieu* | Jean-Baptiste Jeannin (mort introuvable), 1865 | Fribourg (Livres-mystiques a la même copie) | 3,18 Mo | `a_clarifier` ; **dans l'app d'essai** |
| 4 | Augustin, *De la Trinité* | Duchassaing (mort introuvable) et Devoille (1807-1870), 1868 | Fribourg | 1,04 Mo | `a_clarifier` ; **dans l'app d'essai** |
| 5 | Cyrille de Jérusalem, *Catéchèses* | Antoine Faivre (1768-1844), 1844 | Images de pages, Internet Archive | 0,78 Mo, sans les notes | `libre` ; **dans l'app** |
| 5 | Grégoire le Grand, *Dialogues*, livres I à III | Blaise Henry (1812-1863), 1855, édition abrégée | Images de pages, Internet Archive | 0,31 Mo | `libre` ; **dans l'app** |
| 5 | *Didachè*, anonyme | Abbé Auguste Laurent (mort introuvable), 1907 | Wikisource | 0,02 Mo | `a_clarifier` ; **dans l'app d'essai** |

- **Fribourg** : la Bibliothek der Kirchenväter de l'université de Fribourg (`bkv.unifr.ch`). Elle dit ses textes libres d'emploi et demande
  d'en nommer la provenance (lu sur son site le 30 décembre 2026). Elle ne dit pas toujours qui a retouché un texte : chaque livre se compare à une édition imprimée.
- **`a_clarifier`** : la date de mort du traducteur n'est pas trouvée ou, pour la *Vie de saint Antoine*, l'auteur du rajeunissement n'est pas connu. Ces livres n'entrent que dans l'app d'essai.
- **Ensemble** : environ 12,8 Mo de textes, donc 14 Mo dans la base des livres, au rapport mesuré de 1,1 (22 Mo avant la base à part).

## Ce que l'écran devra faire (étape D2)

| Besoin | Proposition |
|---|---|
| Choisir un livre | Liste simple : titre, auteur, traducteur. Pas de couverture |
| Lire | Table des chapitres, taille du texte de l'app, reprise à l'endroit quitté |
| Garder un passage | Même outil que la Bible : couleur, note, partage avec attribution |
| Chercher | Dans un livre ou dans tous, même recherche que la Bible |
| Connaître la source | Page « À propos de ce livre » : édition, licence, lien, réserves |

- **Repère stable** : `livre.édition.chapitre.paragraphe`. Si l'édition change, l'app cherche le passage. Sinon,
  elle garde la note avec « texte introuvable ».
- **Où garder les textes** : un fichier SQLite à part, sous CC BY-SA 4.0, livré avec l'app. Quatre livres
  ajouteraient moins de 4 Mo (**supposé**).

## Recommandation

Commencer par un seul livre validé, pour essayer l'écran. Puis ajouter les autres un par un, chacun avec sa fiche
et l'accord du propriétaire. La Bible passe avant.

## Questions pour le propriétaire

**1. Quels livres ?**
- A : les quatre livres validés, après l'avis d'un prêtre sur le choix des livres et des traductions.
- B : une autre liste, à étudier livre par livre.
- *Conseil : A.*

**2. Acceptes-tu CC BY-SA 4.0 pour ces livres**, dans un fichier à part ?
- A : oui, comme pour la néo-Crampon.
- B : non. Il faut alors refaire chaque saisie depuis le livre imprimé.
- *Conseil : A.*

**3. Par quel livre commencer ?**
- A : *L'Imitation de Jésus-Christ*.
- B : *Introduction à la vie dévote*.
- *Conseil : A. Ses chapitres sont courts, donc faciles à lire et à tester sur un téléphone.*

## Sources

Pages lues le 24 décembre 2026.

1. [Wikisource, *Imitation*, trad. Lamennais](https://fr.wikisource.org/wiki/L’Imitation_de_Jésus-Christ_(Lamennais))
2. [Wikisource, *Introduction à la vie dévote*](https://fr.wikisource.org/wiki/Introduction_à_la_vie_dévote_(Boulenger))
3. [Wikisource, *Traité de la vraie dévotion*](https://fr.wikisource.org/wiki/Traité_de_la_vraie_dévotion_à_la_Sainte_Vierge)
4. [Wikisource, *Le Combat spirituel*](https://fr.wikisource.org/wiki/Le_Combat_spirituel_(Brignon))
5. [Wikisource, *Catéchisme du concile de Trente*](https://fr.wikisource.org/wiki/Catéchisme_du_concile_de_Trente)
6. [Wikisource, *Histoire d'une âme*](https://fr.wikisource.org/wiki/Histoire_d’une_âme)
7. [Wikisource, *Les Confessions*](https://fr.wikisource.org/wiki/Les_Confessions_(Augustin))
8. [Wikisource, *Exercices spirituels*](https://fr.wikisource.org/wiki/Livre:Exercices_spirituels_d'Ignace_de_Loyola,_traduction_Vatier,_1673.pdf)
9. [Wikisource latin, *De imitatione Christi*](https://la.wikisource.org/wiki/De_imitatione_Christi/I)
10. [IdRef](https://www.idref.fr/), notices des auteurs et des traducteurs
