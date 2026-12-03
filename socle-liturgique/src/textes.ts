import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { COND, traiterLignes, vero } from './conditions.ts';

export type Section = { nom: string; condition: string; lignes: string[]; dynamique: boolean };
const ENTETE = new RegExp(String.raw`^\s*\[([\p{L}\p{N}_ #,:-]+)\](?:\s*${COND})?`, 'iu');
const REF = /^\s*@([^\n:]+)?(?::([^\n:]+?))?[^\S\n\r]*(?::(.*))?$/;

export class Corpus {
  cache = new Map<string, Section[] | null>();
  manquants = new Set<string>();
  substitutionsRefusees = new Set<string>();
  racine: string;
  langue: string;
  constructor(racine: string, langue: string) { this.racine = racine; this.langue = langue; }

  lire(domaine: string, fichier: string): Section[] | null {
    const cle = `${domaine}/${fichier}`;
    if (this.cache.has(cle)) return this.cache.get(cle)!;
    const ch = join(this.racine, domaine, this.langue, `${fichier}.txt`);
    const res = existsSync(ch) ? analyser(readFileSync(ch, 'utf8')) : null;
    this.cache.set(cle, res);
    return res;
  }

  // La messe emprunte les communs (et tout fichier absent) à l'office.
  ou(domaine: string, fichier: string): string {
    const emprunte = /C\d/.test(fichier) || !this.lire('missa', fichier);
    return domaine === 'missa' && emprunte && this.lire('horas', fichier) ? 'horas' : domaine;
  }

  sections(domaine: string, fichier: string, vus: string[] = []): Section[] {
    const d = this.ou(domaine, fichier);
    const propres = this.lire(d, fichier);
    if (!propres || vus.includes(`${d}/${fichier}`)) return [];
    const res = propres.filter(s => s.nom !== '__preamble');
    const noms = new Set(res.map(s => s.nom));
    for (const l of propres.find(s => s.nom === '__preamble')?.lignes ?? []) {
      const m = REF.exec(l);
      if (!m?.[1] || m[2]) continue;
      const parent = m[1].trim();
      const heritees = this.sections(d, parent, [...vus, `${d}/${fichier}`]).filter(s => !noms.has(s.nom));
      for (const s of heritees) {
        noms.add(s.nom);
        res.push({ ...s, lignes: s.lignes.map(x => ancrer(x, parent, s.nom)) });
      }
    }
    if (vus.length) return res;
    // Le titre de [Officium] remplace le premier champ de [Rank].
    const titre = res.find(x => x.nom === 'Officium')?.lignes.find(l => l.trim())?.trim();
    if (!titre) return res;
    const rang = res.find(x => x.nom === 'Rank');
    if (!rang) return [...res, { nom: 'Rank', condition: '', lignes: [titre], dynamique: false }];
    return res.map(x => x === rang ? { ...x, lignes: x.lignes.map((l, n) => n ? l : [titre, ...l.split(';;').slice(1)].join(';;')) } : x);
  }

  // Remplace les renvois « @Fichier:Section:substitutions ».
  resoudre(domaine: string, fichier: string, s: Section, prof = 0): { texte: string; dynamique: boolean } {
    let dynamique = s.dynamique;
    const out: string[] = [];
    for (const l of s.lignes) {
      const m = l.startsWith('@') ? REF.exec(l) : null;
      if (!m) { out.push(l); continue; }
      const f = (m[1] ?? fichier).trim(), n = (m[2] ?? s.nom).trim();
      let dom = domaine;
      let cible = prof < 12 ? this.sections(dom, f).find(x => x.nom === n) : undefined;
      if (!cible && prof < 12) {
        // Les communs vivent dans l'office mais renvoient aussi à des propres de la messe, et inversement.
        dom = domaine === 'missa' ? 'horas' : 'missa';
        cible = this.sections(dom, f).find(x => x.nom === n);
      }
      if (!cible) {
        this.manquants.add(`${domaine}/${fichier} [${s.nom}] -> ${f}:${n}`);
        out.push(`⟦manquant ${f}:${n}⟧`);
        continue;
      }
      // Substitution avant développement des renvois internes : elle peut viser le renvoi lui-même.
      const lignes = this.substituer(cible.lignes.join('\n'), m[3] ?? '').split('\n');
      const r = this.resoudre(dom, f, { ...cible, lignes: lignes.map(x => ancrer(x, f, n)) }, prof + 1);
      dynamique ||= r.dynamique || cible.condition !== '';
      out.push(r.texte);
    }
    return { texte: out.join('\n').replace(/\s+$/, ''), dynamique };
  }

  substituer(texte: string, subs: string): string {
    for (const g of subs.matchAll(/s\/([^/]*)\/([^/]*)\/([gism]*)|(!?)(\d+)(?:-(\d+))?/g)) {
      if (g[5]) {
        const l = texte.split('\n'), a = +g[5] - 1, n = g[6] ? +g[6] - a : 1;
        const pris = l.splice(a, n);
        texte = (g[4] ? l : pris).join('\n');
        continue;
      }
      // Remplacement Perl : \1 ou $1, \n, \L (minuscules), \u (capitale), \, (ponctuation échappée).
      const par = (...args: string[]) => {
        let minuscules = false, capitale = false, res = '';
        for (const k of g[2].matchAll(/[\\$]([1-9])|\\([\s\S])|[\s\S]/gu)) {
          if (k[2] === 'L' || k[2] === 'E') { minuscules = k[2] === 'L'; continue; }
          if (k[2] === 'u') { capitale = true; continue; }
          let v = k[1] ? args[+k[1]] ?? '' : k[2] === 'n' ? '\n' : k[2] ?? k[0];
          if (minuscules) v = v.toLowerCase();
          if (capitale && v) { v = v[0].toUpperCase() + v.slice(1); capitale = false; }
          res += v;
        }
        return res;
      };
      try { texte = texte.replace(new RegExp(g[1], g[3] + 'u'), par); }
      catch {
        try { texte = texte.replace(new RegExp(g[1], g[3]), par); }
        catch { this.substitutionsRefusees.add(g[0]); }
      }
    }
    return texte;
  }
}

const ancrer = (l: string, f: string, n: string) => {
  const m = l.startsWith('@') ? REF.exec(l) : null;
  return m ? `@${m[1] ?? f}:${m[2] ?? n}${m[3] ? ':' + m[3] : ''}` : l;
};

export function analyser(brut: string): Section[] {
  const res: Section[] = [];
  let cur: Section | null = { nom: '__preamble', condition: '', lignes: [], dynamique: false };
  res.push(cur);
  for (const l of brut.replace(/^﻿/, '').split(/\r?\n/)) {
    const m = l.startsWith('[') ? ENTETE.exec(l) : null;
    if (!m) { cur?.lignes.push(l); continue; }
    const cond = (m[3] ?? '').trim(), v = vero(cond);
    if (v === false) { cur = null; continue; }
    const nom = m[1];
    cur = { nom, condition: v === null ? cond : '', lignes: [], dynamique: false };
    // Vraie pour 1960 : remplace les versions précédentes. Dynamique : s'ajoute comme variante.
    if (v === true) for (let i = res.length - 1; i >= 0; i--) if (res[i].nom === nom) res.splice(i, 1);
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
