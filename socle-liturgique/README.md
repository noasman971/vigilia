# Socle liturgique

Construit la base SQLite de l'app (rubriques de 1960) à partir d'une copie de
[Divinum Officium](https://github.com/DivinumOfficium/divinum-officium). Node 22.13 ou plus, aucune dépendance.

    npm run import -- <dépôt divinum-officium>            # donnees/public.sqlite : publiable
    npm run import -- <dépôt divinum-officium> --prive    # donnees/prive.sqlite : avec le français, à ne pas diffuser
    npm test                                              # vérifie donnees/public.sqlite

- `src/sources.ts` : source et statut de droits. Seuls `libre` et `licence_ouverte` entrent dans la base publique.
- `textes.dynamique = 1` : le texte contient des conditions à évaluer selon le jour (`traiterLignes`).
- `calendrier` : fêtes fixes seulement. Temps liturgique, préséances et transferts restent à écrire.
- L'index de recherche FTS5 est à créer par l'app.

## Mentions

Textes latins, calendriers et algorithme des conditions : Divinum Officium, licence MIT.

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
