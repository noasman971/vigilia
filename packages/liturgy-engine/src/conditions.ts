// Conditions des fichiers Divinum Officium, d'après SetupString.pl (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
// Logique à trois valeurs : `null` = dépend du jour, à décider dans l'app.

/** Résultat d'une condition : vrai, faux, ou `null` si la réponse dépend du jour. */
export type Verite = boolean | null;

/** Version des rubriques par défaut, au format de Divinum Officium : celles de 1960. */
export const VERSION = 'Rubrics 1960 - 1960';

/**
 * Ce que le jour sait des sujets d'une condition. Un sujet absent donne une valeur inconnue.
 * `version` : version des rubriques (`VERSION` par défaut).
 * `sujets` : valeurs des sujets du jour, par exemple `{ tempore: 'Paschæ' }`.
 */
export type Contexte = { version?: string; sujets?: Record<string, string> };

const SUJETS = new Set([
  'rubricis',
  'rubrica',
  'tempore',
  'missa',
  'communi',
  'die',
  'feria',
  'commune',
  'votiva',
  'officio',
  'ad',
  'mense',
  'anno',
  'dioecesis',
  'tonus',
  'toni',
]);
const STATIQUES = new Set(['rubricis', 'rubrica', 'communi']);

const PREDICATS: Record<string, (s: string) => boolean> = {
  tridentina: (s) => /Trident/.test(s),
  monastica: (s) => /Monastic/.test(s),
  innovata: (s) => /2020 USA|NewCal/i.test(s),
  innovatis: (s) => /2020 USA|NewCal/i.test(s),
  paschali: (s) => /Paschæ|Ascensionis|Octava Pentecostes/i.test(s),
  'post septuagesimam': (s) => /Septua|Quadra|Passio/i.test(s),
  prima: (s) => s === '1',
  secunda: (s) => s === '2',
  tertia: (s) => s === '3',
  longior: (s) => s === '1',
  brevior: (s) => s === '2',
  'summorum pontificum': (s) => /194[2-9]|195[45]|196/.test(s),
  feriali: (s) => /feria|vigilia/i.test(s),
  'in solemnitatibus': (s) => /solemnis|resurrectionis/i.test(s),
  'in hieme': (s) => /hieme|Adventus|Nativitatis|Epiphani|gesimæ|Passionis/i.test(s),
  'in æstate': (s) => !/hieme|Adventus|Nativitatis|Epiphani|gesimæ|Passionis/i.test(s),
};

function terme(t: string, ctx: Contexte): Verite {
  // « split » rend toujours au moins un élément : la valeur par défaut ne sert qu'au typage.
  const [premier = '', ...reste] = t.trim().split(/\s+/);
  let sujet = premier;
  let predicat = reste.join(' ');
  if (!predicat) {
    predicat = sujet;
    sujet = '';
  }
  if (sujet && !SUJETS.has(sujet.toLowerCase())) {
    predicat = `${sujet} ${predicat}`;
    sujet = '';
  }
  sujet = (sujet || 'tempore').toLowerCase();
  const valeur = STATIQUES.has(sujet) ? (ctx.version ?? VERSION) : ctx.sujets?.[sujet];
  if (valeur === undefined) return null;
  const f = PREDICATS[predicat.toLowerCase()];
  return f ? f(valeur) : new RegExp(predicat, 'iu').test(valeur);
}

/**
 * Évalue une condition de Divinum Officium, par exemple « rubrica 196 aut tempore paschali ».
 * @param condition Texte de la condition, sans parenthèses.
 * @param ctx Version des rubriques et sujets connus du jour.
 * @returns `true` ou `false`, ou `null` si la réponse dépend d'un sujet du jour absent de `ctx`.
 */
export function vero(condition: string, ctx: Contexte = {}): Verite {
  const c = condition.trim();
  if (!c) return true;
  let total: Verite = false;
  for (const branche of c.split(/\baut\b/)) {
    let nie = false;
    let v: Verite = true;
    for (const m of branche.split(/\b(et|nisi)\b/)) {
      if (m === 'nisi') {
        nie = true;
        continue;
      }
      if (m === 'et' || !m.trim()) continue;
      const x = terme(m, ctx);
      if (x === null) {
        v = null;
        continue;
      }
      if (x === nie) {
        v = false;
        break;
      }
    }
    if (v === true) return true;
    if (v === null) total = null;
  }
  return total;
}

const POIDS: Record<string, number> = { sed: 1, vero: 1, atque: 2, attamen: 3, si: 0, deinde: 1 };
const ARRIERE = new Set(['sed', 'vero', 'atque', 'attamen']);
const PORTEE = String.raw`(?:\bloco\s+(?:hu[ij]us\s+versus|horum\s+versuum)\b)?\s*(?:\b(?:(?:dicitur|dicuntur)(?:\s+semper)?|(?:h[io]c\s+versus\s+)?omittitur|(?:(?:hæc|haec|hi)\s+versus\s+)?omittuntur)\b)?`;
/** Motif d'une condition entre parenthèses, avec son mot de liaison et sa portée. */
export const COND = String.raw`\(\s*((?:sed|vero|atque|attamen|si|deinde)\b)*(.*?)(${PORTEE})?\s*\)`;
const LIGNE_COND = new RegExp(`^\\s*${COND}\\s*(.*)$`, 'i');
const VIDE = /^\s*_?\s*$/;
const NULLE = 0,
  LIGNE = 1,
  BLOC = 2,
  NID = 3;

/**
 * Applique les conditions « (sed rubrica …) » à une suite de lignes, comme SetupString.pl.
 * @param lignes Lignes brutes d'une section.
 * @param ctx Version des rubriques et sujets connus du jour.
 * @returns Les lignes retenues, et `dynamique: true` si une condition dépend du jour.
 */
export function traiterLignes(
  lignes: string[],
  ctx: Contexte = {},
): { lignes: string[]; dynamique: boolean } {
  type Cadre = [0 | 1 | 2, number]; // 0 non satisfait, 1 satisfait, 2 factice
  const sortie: string[] = [];
  let pile: Cadre[] = [[1, NID]];
  const bornes: number[] = [-1];
  let dynamique = false;
  for (let ligne of lignes) {
    const m = LIGNE_COND.exec(ligne);
    if (m) {
      const mot = (m[1] ?? '').toLowerCase(),
        portee = m[3] ?? '';
      const force = POIDS[mot] ?? 0;
      const r = vero(m[2] ?? '', ctx);
      if (r === null) dynamique = true;
      const resultat = r === true;
      const arriere = /versuum|omittuntur/i.test(portee)
        ? NID
        : /versus|omittitur/i.test(portee)
          ? BLOC
          : !/semper/i.test(portee) && ARRIERE.has(mot)
            ? LIGNE
            : NULLE;
      let avant = /omittitur|omittuntur/i.test(portee)
        ? NULLE
        : /dicuntur/i.test(portee)
          ? arriere === BLOC
            ? BLOC
            : NID
          : arriere === BLOC || arriere === NID
            ? BLOC
            : LIGNE;
      let ok = resultat;
      ligne = m[4] ?? '';
      const dern = bornes.length - 1;
      if (pile[pile.length - 1]![0] === 1 || force >= dern) {
        if (force >= dern) pile = [];
        else if (force >= dern - (pile.length - 1)) pile.length = Math.max(0, dern - force);
        if (resultat) {
          const mur = dern >= force ? bornes[force]! : -1;
          if (arriere === LIGNE) {
            if (sortie.length - 1 > mur) sortie.pop();
          } else if (arriere === BLOC) {
            while (sortie.length - 1 > mur && !VIDE.test(sortie[sortie.length - 1]!)) sortie.pop();
            while (sortie.length - 1 > mur && VIDE.test(sortie[sortie.length - 1]!)) sortie.pop();
          } else if (arriere === NID) sortie.length = Math.min(sortie.length, mur + 1);
        }
        if (avant === NULLE) {
          avant = NID;
          ok = true;
        }
        if (ok) for (let i = 0; i <= force; i++) bornes[i] = sortie.length - 1;
        while (force < bornes.length - 1 - (pile.length - 1) - 1) pile.push([2, avant]);
        pile.push([ok ? 1 : 0, avant]);
      }
      if (!ligne) continue;
    }
    ligne = ligne.replace(/^~/, '');
    if (pile[pile.length - 1]![0] === 1) sortie.push(ligne);
    while (pile[pile.length - 1]![1] === LIGNE || (pile[pile.length - 1]![1] === BLOC && VIDE.test(ligne))) {
      do {
        pile.pop();
      } while (pile.length && pile[pile.length - 1]![0] === 2);
      if (!pile.length) pile.push([1, NID]);
    }
  }
  return { lignes: sortie, dynamique };
}
