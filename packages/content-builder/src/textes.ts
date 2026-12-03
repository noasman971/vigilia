import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { COND, traiterLignes, vero } from '@vigilia/liturgy-engine';

/**
 * Une section d'un fichier de Divinum Officium (« [Introitus] », « [Oratio] »…).
 * `condition` : condition gardée parce qu'elle dépend du jour (vide sinon).
 * `dynamique` : les lignes gardent des conditions à évaluer selon le jour.
 */
export type Section = { nom: string; condition: string; lignes: string[]; dynamique: boolean };
const ENTETE = new RegExp(String.raw`^\s*\[([\p{L}\p{N}_ #,:-]+)\](?:\s*${COND})?`, 'iu');
const REF = /^\s*@([^\n:]+)?(?::([^\n:]+?))?[^\S\n\r]*(?::(.*))?$/;

/**
 * Lecture des fichiers d'une langue de Divinum Officium (web/www/<domaine>/<langue>/…),
 * avec héritages (« @Parent ») et renvois (« @Fichier:Section:substitutions »).
 * Garde la trace des renvois introuvables et des substitutions refusées.
 */
export class Corpus {
  cache = new Map<string, Section[] | null>();
  manquants = new Set<string>();
  substitutionsRefusees = new Set<string>();
  racine: string;
  langue: string;
  /**
   * @param racine Dossier web/www de la copie de Divinum Officium.
   * @param langue Dossier de langue : « Latin », « Francais »…
   */
  constructor(racine: string, langue: string) {
    this.racine = racine;
    this.langue = langue;
  }

  /**
   * Lit et découpe un fichier, sans résoudre ses renvois. Résultat mis en cache.
   * @param domaine « missa » ou « horas ».
   * @param fichier Chemin sans extension, par exemple « Sancti/10-07 ».
   * @returns Les sections, préambule compris, ou `null` si le fichier n'existe pas.
   */
  lire(domaine: string, fichier: string): Section[] | null {
    const cle = `${domaine}/${fichier}`;
    if (this.cache.has(cle)) return this.cache.get(cle)!;
    const ch = join(this.racine, domaine, this.langue, `${fichier}.txt`);
    const res = existsSync(ch) ? analyser(readFileSync(ch, 'utf8')) : null;
    this.cache.set(cle, res);
    return res;
  }

  /**
   * Domaine où lire un fichier : la messe emprunte les communs (et tout fichier absent) à l'office.
   * @returns « horas » ou le domaine demandé.
   */
  ou(domaine: string, fichier: string): string {
    const emprunte = /C\d/.test(fichier) || !this.lire('missa', fichier);
    return domaine === 'missa' && emprunte && this.lire('horas', fichier) ? 'horas' : domaine;
  }

  /**
   * Sections d'un fichier, avec celles héritées de ses parents (« @Parent » dans le préambule).
   * Le titre de [Officium] remplace le premier champ de [Rank].
   * @param vus Fichiers déjà parcourus, pour arrêter un héritage circulaire.
   */
  sections(domaine: string, fichier: string, vus: string[] = []): Section[] {
    const d = this.ou(domaine, fichier);
    const propres = this.lire(d, fichier);
    if (!propres || vus.includes(`${d}/${fichier}`)) return [];
    const res = propres.filter((s) => s.nom !== '__preamble');
    const noms = new Set(res.map((s) => s.nom));
    for (const l of propres.find((s) => s.nom === '__preamble')?.lignes ?? []) {
      const m = REF.exec(l);
      if (!m?.[1] || m[2]) continue;
      const parent = m[1].trim();
      const heritees = this.sections(d, parent, [...vus, `${d}/${fichier}`]).filter((s) => !noms.has(s.nom));
      for (const s of heritees) {
        noms.add(s.nom);
        res.push({ ...s, lignes: s.lignes.map((x) => ancrer(x, parent, s.nom)) });
      }
    }
    if (vus.length) return res;
    // Le titre de [Officium] remplace le premier champ de [Rank].
    const titre = res
      .find((x) => x.nom === 'Officium')
      ?.lignes.find((l) => l.trim())
      ?.trim();
    if (!titre) return res;
    const rang = res.find((x) => x.nom === 'Rank');
    if (!rang) return [...res, { nom: 'Rank', condition: '', lignes: [titre], dynamique: false }];
    return res.map((x) =>
      x === rang
        ? { ...x, lignes: x.lignes.map((l, n) => (n ? l : [titre, ...l.split(';;').slice(1)].join(';;'))) }
        : x,
    );
  }

  /**
   * Remplace les renvois « @Fichier:Section:substitutions » par le texte visé, sur 12 niveaux au plus.
   * Un renvoi introuvable devient « ⟦manquant Fichier:Section⟧ » et s'ajoute à `manquants`.
   * @returns Le texte résolu, et `dynamique: true` s'il dépend du jour.
   */
  resoudre(domaine: string, fichier: string, s: Section, prof = 0): { texte: string; dynamique: boolean } {
    let dynamique = s.dynamique;
    const out: string[] = [];
    for (const l of s.lignes) {
      const m = l.startsWith('@') ? REF.exec(l) : null;
      if (!m) {
        out.push(l);
        continue;
      }
      const f = (m[1] ?? fichier).trim(),
        n = (m[2] ?? s.nom).trim();
      let dom = domaine;
      let cible = prof < 12 ? this.sections(dom, f).find((x) => x.nom === n) : undefined;
      if (!cible && prof < 12) {
        // Les communs vivent dans l'office mais renvoient aussi à des propres de la messe, et inversement.
        dom = domaine === 'missa' ? 'horas' : 'missa';
        cible = this.sections(dom, f).find((x) => x.nom === n);
      }
      if (!cible) {
        this.manquants.add(`${domaine}/${fichier} [${s.nom}] -> ${f}:${n}`);
        out.push(`⟦manquant ${f}:${n}⟧`);
        continue;
      }
      // Substitution avant développement des renvois internes : elle peut viser le renvoi lui-même.
      const lignes = this.substituer(cible.lignes.join('\n'), m[3] ?? '').split('\n');
      const r = this.resoudre(dom, f, { ...cible, lignes: lignes.map((x) => ancrer(x, f, n)) }, prof + 1);
      dynamique ||= r.dynamique || cible.condition !== '';
      out.push(r.texte);
    }
    return { texte: out.join('\n').replace(/\s+$/, ''), dynamique };
  }

  /**
   * Applique les substitutions d'un renvoi : « s/motif/remplacement/drapeaux » à la façon de Perl,
   * ou sélection de lignes (« 2 », « 2-4 », « !2 »). Une expression refusée va dans
   * `substitutionsRefusees` et le texte reste inchangé.
   */
  substituer(texte: string, subs: string): string {
    for (const g of subs.matchAll(/s\/([^/]*)\/([^/]*)\/([gism]*)|(!?)(\d+)(?:-(\d+))?/g)) {
      if (g[5]) {
        const l = texte.split('\n'),
          a = +g[5] - 1,
          n = g[6] ? +g[6] - a : 1;
        const pris = l.splice(a, n);
        texte = (g[4] ? l : pris).join('\n');
        continue;
      }
      // Remplacement Perl : \1 ou $1, \n, \L (minuscules), \u (capitale), \, (ponctuation échappée).
      const par = (...args: string[]) => {
        let minuscules = false,
          capitale = false,
          res = '';
        for (const k of g[2]!.matchAll(/[\\$]([1-9])|\\([\s\S])|[\s\S]/gu)) {
          if (k[2] === 'L' || k[2] === 'E') {
            minuscules = k[2] === 'L';
            continue;
          }
          if (k[2] === 'u') {
            capitale = true;
            continue;
          }
          let v = k[1] ? (args[+k[1]] ?? '') : k[2] === 'n' ? '\n' : (k[2] ?? k[0]);
          if (minuscules) v = v.toLowerCase();
          if (capitale && v) {
            v = v[0]!.toUpperCase() + v.slice(1);
            capitale = false;
          }
          res += v;
        }
        return res;
      };
      try {
        texte = texte.replace(new RegExp(g[1]!, g[3] + 'u'), par);
      } catch {
        try {
          texte = texte.replace(new RegExp(g[1]!, g[3]), par);
        } catch {
          this.substitutionsRefusees.add(g[0]);
        }
      }
    }
    return texte;
  }
}

const ancrer = (l: string, f: string, n: string) => {
  const m = l.startsWith('@') ? REF.exec(l) : null;
  return m ? `@${m[1] ?? f}:${m[2] ?? n}${m[3] ? ':' + m[3] : ''}` : l;
};

/**
 * Découpe le texte brut d'un fichier en sections et tranche les conditions pour 1960
 * (`vero`, `traiterLignes`). Une section dont la condition est fausse est écartée ;
 * une condition qui dépend du jour est gardée.
 * @param brut Contenu du fichier, BOM éventuel compris.
 * @returns Les sections, la première étant le préambule (« __preamble »).
 */
export function analyser(brut: string): Section[] {
  const res: Section[] = [];
  let cur: Section | null = { nom: '__preamble', condition: '', lignes: [], dynamique: false };
  res.push(cur);
  // Retire la marque d'ordre des octets (BOM, U+FEFF) en tête de fichier.
  for (const l of brut.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const m = l.startsWith('[') ? ENTETE.exec(l) : null;
    if (!m) {
      cur?.lignes.push(l);
      continue;
    }
    const cond = (m[3] ?? '').trim(),
      v = vero(cond);
    if (v === false) {
      cur = null;
      continue;
    }
    const nom = m[1]!;
    cur = { nom, condition: v === null ? cond : '', lignes: [], dynamique: false };
    // Vraie pour 1960 : remplace les versions précédentes. Dynamique : s'ajoute comme variante.
    if (v === true) for (let i = res.length - 1; i >= 0; i--) if (res[i]!.nom === nom) res.splice(i, 1);
    res.push(cur);
  }
  for (const s of res) {
    while (s.lignes.length && !s.lignes.at(-1)!.trim()) s.lignes.pop();
    const t = traiterLignes(s.lignes);
    // Une section qui dépend du jour reste brute : l'app rejouera traiterLignes avec son contexte.
    if (t.dynamique) s.dynamique = true;
    else s.lignes = t.lignes;
  }
  return res;
}
