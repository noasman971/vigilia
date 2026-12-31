# Horaires de confession des paroisses

Lit les confessions sur les sites des paroisses du monde, et écrit le fichier que l'app reçoit chaque jour. Règles et place dans
l'app : [docs/eglises.md](../../docs/eglises.md).

Rien n'est relu avant de sortir : un horaire sort seul si **chaque mot** autour de lui est compris. Au moindre doute, l'app renvoie à
la page de la paroisse.

## S'en servir

```bash
HORAIRES_CONTACT=https://… npm run horaires -w @vigilia/parish-times -- tout
```

| Commande | Ce qu'elle fait |
|---|---|
| `ouvrir` | Ouvre `http://127.0.0.1:4170` : corriger un horaire, ajouter une paroisse, en retirer une |
| `eglises` | La liste : églises et sites d'Ember, puis sites qui manquent d'OpenStreetMap. Deux minutes la première fois |
| `tournee` | Visite les sites. Arrêtée, elle reprend où elle en était |
| `exporter` | Écrit `horaires.json`, le fichier public du jour. Refuse s'il a perdu plus de la moitié des églises |
| `tout` | Les trois à la suite |
| `app` | Met la liste dans `content/private/bibliotheque/eglises-paroisses/`, pour l'app d'essai, et la date dans sa fiche |

`HORAIRES_CONTACT`, une page ou un courriel public, est donné à chaque site : sans lui, aucune visite. Base et export :
`.cache/horaires/`, hors de Git ; `HORAIRES_DOSSIER` les met ailleurs. `HORAIRES_MINUTES` borne une tournée ;
`UV_THREADPOOL_SIZE=64` évite que les noms de sites, demandés tous ensemble, se fassent attendre.

## Corriger un horaire signalé

1. Un courriel arrive, écrit par « Signaler une erreur d'horaire » dans l'app. Il donne le **numéro** de l'église.
2. Vérifier auprès de la paroisse : son site, un appel, le bulletin.
3. `eglises` la première fois, puis `ouvrir` : coller le numéro, écrire le bon horaire et où il a été vérifié.
4. Committer `decisions.json` : la tournée du lendemain en tient compte, et l'app le reçoit.

La correction remplace le site jusqu'à ce qu'il publie autre chose. « La paroisse ne veut pas » arrête les visites et ôte ses
horaires. `decisions.json` ne nomme jamais qui a signalé.

## Allumer la mise à jour de chaque jour

`.github/workflows/horaires.yml` est éteint. Pour l'allumer : _Settings > Secrets and variables > Actions > Variables_, créer
`HORAIRES_CONTACT`, puis _Actions > Horaires des paroisses > Run workflow_ pour la première fois.

## Comment il lit

| Étape | Fichiers |
|---|---|
| Listes | `ember.ts`, `openstreetmap.ts` (même endroit et même nom), `parish-list.ts` (annuaire d'un diocèse : nom exact, ville et rue écrites sur la page) |
| Visite | `round.ts`, `visit.ts`, `visitor.ts`, `robots.ts`, `page-links.ts` |
| Page ou PDF → lignes | `page-text.ts`, `document-text.ts` (deux colonnes ne se mélangent pas) |
| Lignes → horaires | `mention-finder.ts`, `time-reader.ts`, `vocabulary.ts` : dix langues, français, anglais, espagnol, portugais, italien, allemand, polonais, hongrois, néerlandais, catalan |
| De quelle église ? | `subject.ts` : sa page, la seule du site, ou la seule nommée ; `split-mention.ts` partage un passage qui en nomme plusieurs |
| Est-ce sûr ? | `certainty.ts`, `known-words.ts` ; sinon, la page vaut-elle un lien ? `announcement.ts` |
| Sortie | `export-times.ts`, `publication.ts`, `corrections.ts`, `decisions.ts` |

**Respect des sites** : `robots.txt` obéi, et sans réponse claire on n'entre pas ; une page à la fois par site, deux secondes au moins
entre deux ; deux sites au plus par serveur ; une visite par jour ; trois minutes au plus. Un site qui demande de ralentir est laissé, et
revu deux fois moins vite. Une page inchangée n'est pas retéléchargée. L'outil se nomme et donne le contact.

**Ce qui n'est jamais gardé** : nom de prêtre, téléphone, courriel. Aucun lieu de la FSSPX.

**Ce qu'il ne lit pas** : un site qui n'affiche rien sans JavaScript, un PDF fait d'images, Facebook. « Lu sur le site » ne veut pas
dire que le site est à jour : l'app donne le jour et le lien.

Si l'outil lit autrement, augmenter `READING` (`store.ts`) : les pages inchangées sont relues une fois.
