// Ordinaire de la messe, au fil, sur la base publique : titres, crochets et appels de l'Ordo que le moteur
// connaît ; toutes les messes de 2020-2050 sous les réglages par défaut (ordre des parties, omissions,
// aucun texte absent, aucun appel oublié) ; jours types, morceau par morceau. Ni texte ni extrait ici :
// jetons, sections et nombres (mesurés le 23 décembre 2026, commit épinglé de Divinum Officium). La
// comparaison avec DO est dans tools/reference (`missa.ordinary.*`). Exige content/build/public.sqlite
// (npm run test:contenu).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  composeMass,
  composeOrdinary,
  convertDayOfYearToDate,
  countDaysInYear,
  findRubricDecision,
  MASS_PART_KEYS,
  ORDINARY_CALL_NAMES,
  ORDINARY_HOOK_NAMES,
  parseCivilDate,
  parseEngineSettings,
  PART_ANCHORS,
  planMass,
  readCallToken,
  readOrdoLines,
  type ComposedOrdinary,
  type EngineSettingsInput,
  type MassPart,
  type MassPartKey,
} from '@vigilia/liturgy-engine';

const PUBLIC_DATABASE_PATH = fileURLToPath(new URL('../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(
    `Base publique absente : ${PUBLIC_DATABASE_PATH}. Lancer d'abord « npm run contenu:construire ».`,
  );
}
const database = openContentDatabase(PUBLIC_DATABASE_PATH);
afterAll(() => database.close());
const data = readCalendarData(database.rows);
const texts = createTextLookup(database.rows);
const CURRENT = parseEngineSettings({ policy: 'current' });

/** Messe d'un jour, au fil. */
function compose(date: string, massNumber = 1, input: EngineSettingsInput = {}): ComposedOrdinary {
  const settings = parseEngineSettings({ policy: 'divinum-officium', ...input });
  return composeOrdinary(planMass(parseCivilDate(date), data, settings), massNumber, data, texts, settings);
}

const readPart = (ordinary: ComposedOrdinary, key: MassPartKey): MassPart | undefined =>
  ordinary.parts.find((part) => part.key === key);

/** Omissions d'une messe : « partie : ce qui est omis, raison ». */
function listOmissions({ parts }: ComposedOrdinary): string[] {
  return parts.flatMap(({ key, omission, blocks }) => {
    const items = blocks.flatMap((block) => block.items);
    const omissions = [omission, ...items].filter((item) => item?.kind === 'omission');
    return omissions.map(({ item, reason }) => `${key} : ${item}, ${reason}`);
  });
}

/** Morceaux d'une partie : « jeton section » (« Ordo » pour ses lignes, « + » : jointe à ce qui précède). */
function describePart(ordinary: ComposedOrdinary, key: MassPartKey): string[] {
  const items = readPart(ordinary, key)?.blocks.flatMap((block) => block.items) ?? [];
  return items.map((item) => {
    if (item.kind === 'omission') return `[${item.item}]`;
    const place = `${item.token ?? 'Ordo'} ${item.token === null ? '' : (item.sources[0]?.section ?? '')}`;
    return `${item.isJoined ? '+ ' : ''}${place.trim()}`;
  });
}

const countBy = (values: readonly string[]): Record<string, number> =>
  values.reduce<Record<string, number>>(
    (counts, value) => ({ ...counts, [value]: (counts[value] ?? 0) + 1 }),
    {},
  );

describe('Ordo de la base : ce que le moteur en connaît', () => {
  const ordo = readOrdoLines(texts);

  it('chaque partie commence une fois ; l’Évangile a trois formes, l’encensement deux places', () => {
    const counts = PART_ANCHORS.map(({ key, pattern }) => [
      key,
      ordo.filter((line) => pattern.test(line)).length,
    ]);
    const expected = PART_ANCHORS.map(({ key }) => [key, { gospel: 3, incensation: 2 }[key as string] ?? 1]);
    expect(counts).toEqual(expected);
    const titles = ordo.filter((line) => /^\s*#/.test(line));
    const known = titles.filter((line) => PART_ANCHORS.some(({ pattern }) => pattern.test(line)));
    expect(known).toEqual(titles);
  });

  it('chaque fonction « !*& » est connue ; « !& » : l’Agnus Dei seul', () => {
    const hooks = ordo.flatMap((line) => /^\s*!\*&(\w+)/.exec(line)?.[1] ?? []);
    expect([...hooks].sort()).toEqual([...ORDINARY_HOOK_NAMES].sort());
    const inner = ordo.filter((line) => /^\s*!&/.test(line)).map((line) => line.trim());
    expect(inner).toEqual(['!&AgnusHook']);
  });

  it('chaque appel « & » est connu, et le moteur n’en connaît pas d’autre', () => {
    const calls = ordo.map(readCallToken).filter((token) => token?.startsWith('&'));
    expect([...new Set(calls)].sort()).toEqual([...ORDINARY_CALL_NAMES].sort());
  });
});

describe('toutes les messes de 2020-2050, réglages par défaut', () => {
  /** Ce qui ne doit jamais arriver, pour une messe. */
  function listProblems(ordinary: ComposedOrdinary): string[] {
    const keys = ordinary.parts.map((part) => part.key);
    const sorted = MASS_PART_KEYS.filter((key) => keys.includes(key));
    const problems = sorted.join() === keys.join() ? [] : [`ordre : ${keys.join()}`];
    for (const { key, blocks, omission } of ordinary.parts) {
      const items = blocks.flatMap((block) => block.items);
      if (items.length === 0 && omission === null) problems.push(`${key} : vide`);
      if (blocks.some((block) => block.items.length === 0)) problems.push(`${key} : paragraphe vide`);
      for (const item of items) {
        if (item.kind !== 'text') continue;
        if (item.text.trim() === '' || item.text.includes('⟦')) problems.push(`${key} : texte absent`);
        if (item.sources.length === 0) problems.push(`${key} : sans source`);
        if (/N\.[pb]/.test(item.text)) problems.push(`${key} : nom non remplacé`);
        if (item.text.split('\n').some((line) => readCallToken(line) !== null))
          problems.push(`${key} : appel non développé`);
      }
    }
    return problems;
  }

  it('aucun problème ; nombre de messes de chaque omission ; décision consultée 93 jours', () => {
    const problems = new Map<string, string>();
    const omissions: Record<string, number> = {};
    const forms: Record<string, number> = {};
    const incensationDays = new Set<string>();
    const footOfTheAltarDays = new Set<string>();
    const requiemPrayerDays = new Set<string>();
    for (let year = 2020; year <= 2050; year++) {
      for (let day = 1; day <= countDaysInYear(year); day++) {
        const date = convertDayOfYearToDate(year, day);
        const plan = planMass(date, data, CURRENT);
        for (const { massNumber, explanation } of plan.masses) {
          const ordinary = composeOrdinary(plan, massNumber, data, texts, CURRENT);
          const label = `${date.year}-${date.month}-${date.day}`;
          for (const problem of listProblems(ordinary)) problems.set(problem, label);
          for (const omission of listOmissions(ordinary))
            omissions[omission] = (omissions[omission] ?? 0) + 1;
          const form = MASS_PART_KEYS.filter((key) => ['prelude', 'incensation', 'post-missam'].includes(key))
            .filter((key) => readPart(ordinary, key) !== undefined)
            .join(' ');
          forms[form] = (forms[form] ?? 0) + 1;
          if (ordinary.explanation.decisions.some((item) => item.decisionId === 'lowMassIncensation'))
            incensationDays.add(label);
          // Messe des Rogations : prières au bas de l'autel dites, sans omission (question au registre).
          const omitsFoot = readPart(ordinary, 'foot-of-the-altar')?.omission?.reason === 'rule';
          const isRogationMass = explanation.steps.some((step) => step.ruleId === 'color.rogation-mass');
          if (isRogationMass && listOmissions(ordinary).some((item) => item.startsWith('foot-of-the-altar')))
            problems.set('Rogations : prières au bas de l’autel omises', label);
          if (omitsFoot || isRogationMass) footOfTheAltarDays.add(label);
          // Messe des défunts : la prière qui suit l'Évangile est montrée (question au registre).
          const isRequiem = listOmissions(ordinary).includes('conclusion : blessing, requiem');
          if (isRequiem && describePart(ordinary, 'gospel').includes('$Laus tibi Laus tibi'))
            requiemPrayerDays.add(label);
        }
      }
    }
    expect([...problems]).toEqual([]);
    expect(forms).toEqual({
      '': 11375,
      prelude: 62,
      'prelude incensation': 124,
      'incensation post-missam': 31,
    });
    expect(incensationDays.size).toBe(93);
    // 93 jours où la règle les omet, et 15 messes des Rogations (CR n. 424e).
    const { appliesOn } = findRubricDecision('footOfTheAltarAfterProcession')!;
    expect(appliesOn).toMatchObject({ kind: 'measured', expectedCount: footOfTheAltarDays.size });
    expect(footOfTheAltarDays.size).toBe(108);
    const requiemPrayer = findRubricDecision('requiemPrayerAfterGospel')!;
    expect(requiemPrayer.appliesOn).toMatchObject({
      kind: 'measured',
      expectedCount: requiemPrayerDays.size,
    });
    expect(requiemPrayerDays.size).toBe(31);
    expect(omissions).toEqual({
      'foot-of-the-altar : part, rule': 93,
      'foot-of-the-altar : psalm-42, passiontide': 361,
      'foot-of-the-altar : psalm-42, requiem': 93,
      'gloria : part, plan': 3695,
      'collect : dominus-vobiscum, ember-lessons': 405,
      'gospel : gospel-dialogue, passion-gospel': 93,
      'creed : part, plan': 8213,
      'offertory : gloria-patri, passiontide': 392,
      'offertory : gloria-patri, requiem': 93,
      'communion-preparation : prayer-for-peace, requiem': 93,
      'communion-preparation : prayer-for-peace, rule': 31,
      'communion-preparation : kiss-of-peace, low-mass': 11375,
      'communion-preparation : kiss-of-peace, requiem': 93,
      'communion-preparation : kiss-of-peace, rule': 31,
      'communion-preparation : communion-of-the-faithful, linked-text': 11530,
      'conclusion : blessing, requiem': 93,
      'conclusion : blessing, rule': 31,
      'last-gospel : part, plan': 93,
      'leonine-prayers : part, solemn-mass': 62,
    });
  }, 600_000);
});

describe('jours types', () => {
  it('7 octobre 2026, N.-D. du Rosaire : un jour ordinaire', () => {
    const ordinary = compose('2026-10-07');
    expect(listOmissions(ordinary)).toEqual([
      'communion-preparation : kiss-of-peace, low-mass',
      'communion-preparation : communion-of-the-faithful, linked-text',
    ]);
    expect(describePart(ordinary, 'introit')).toEqual([
      '&introitus Introitus',
      '&Gloria Gloria',
      '&introitus Introitus',
    ]);
    expect(describePart(ordinary, 'gospel')).toEqual([
      'Ordo',
      '&evangelium Evangelium',
      '$Gloria tibi Gloria tibi',
      '&evangelium Evangelium',
      '$Laus tibi Laus tibi',
    ]);
    expect(describePart(ordinary, 'canon').slice(0, 7)).toEqual([
      'Ordo',
      'Ordo',
      '&communicantes C-common1962',
      '+ Ordo',
      'Ordo',
      '+ Ordo',
      'Ordo',
    ]);
    expect(ordinary.explanation.steps).toEqual([]);
  });

  it('2 février, Cendres et Rameaux 2026 : encensement montré, ou non selon l’option', () => {
    for (const date of ['2026-02-02', '2026-02-18', '2026-03-29']) {
      const omitted = readPart(compose(date), 'foot-of-the-altar')?.omission;
      expect(omitted, date).toMatchObject({ item: 'part', reason: 'rule', codeNumbers: ['424'] });
      const listKeys = (option: string) =>
        compose(date, 1, { overrides: { lowMassIncensation: option } }).parts.map((part) => part.key);
      const shown = listKeys('do');
      expect(shown.slice(0, 4), date).toEqual(['prelude', 'foot-of-the-altar', 'incensation', 'introit']);
      expect(listKeys('solemn-mass-only'), date).toEqual(shown.filter((key) => key !== 'incensation'));
    }
  });

  it('Jeudi saint 2026, messe du soir : forme solennelle, Communicantes propre, Mandatum', () => {
    const ordinary = compose('2026-04-02', 2);
    expect(listOmissions(ordinary)).toEqual([
      'foot-of-the-altar : psalm-42, passiontide',
      'creed : part, plan',
      'offertory : gloria-patri, passiontide',
      'communion-preparation : prayer-for-peace, rule',
      'communion-preparation : kiss-of-peace, rule',
      'communion-preparation : communion-of-the-faithful, linked-text',
      'conclusion : blessing, rule',
      'last-gospel : part, plan',
      'leonine-prayers : part, solemn-mass',
    ]);
    expect(describePart(ordinary, 'canon').slice(0, 4)).toEqual([
      'Ordo',
      'Ordo',
      '&communicantes Communicantes',
      'Ordo',
    ]);
    const { blocks } = readPart(ordinary, 'offertory')!;
    expect(blocks.map((block) => block.title).filter((title) => title !== null)).toEqual(['Incensatio']);
    const mandatum = readPart(ordinary, 'gospel')!.blocks[0]!.items[5]!;
    // Rubriques montrées : des lignes « ! » simples, et des passages « <<…>> ».
    expect(mandatum).toMatchObject({ kind: 'text', token: '&evangelium', parentheses: 'said' });
    expect(mandatum.kind === 'text' && /^! /m.test(mandatum.text)).toBe(true);
    expect(readPart(ordinary, 'conclusion')!.blocks[1]!.items[0]).toMatchObject({
      sources: [{ section: 'IteMissa', lines: [5, 6] }],
    });
  });

  it('Jeudi saint 2026, messe chrismale : baiser de paix ; vendredi et samedi saints : [Prelude] seule', () => {
    const chrism = listOmissions(compose('2026-04-02', 1));
    expect(chrism.filter((omission) => omission.includes('kiss-of-peace'))).toEqual([]);
    for (const date of ['2026-04-03', '2026-04-04']) {
      const { parts, isFullText } = compose(date);
      expect([isFullText, parts.map((part) => part.key)], date).toEqual([true, ['prelude']]);
      expect(parts[0]!.blocks.length, date).toBeGreaterThan(5);
    }
  });

  it('2 novembre 2026 : une seule forme de l’Évangile, celle des défunts ; « Requiescant »', () => {
    const ordinary = compose('2026-11-02', 3);
    expect(describePart(ordinary, 'gospel').filter((piece) => piece === 'Ordo')).toHaveLength(1);
    expect(countBy(listOmissions(ordinary))).toMatchObject({ 'conclusion : blessing, requiem': 1 });
    expect(readPart(ordinary, 'conclusion')!.blocks[1]!.items[0]).toMatchObject({
      sources: [{ section: 'IteMissa', lines: [7, 8] }],
    });
  });

  it('Pâques et Noël 2026 : inserts du canon, joints à la phrase', () => {
    const listCanonCalls = (date: string) =>
      describePart(compose(date), 'canon').filter((piece) => piece.includes('&'));
    expect(listCanonCalls('2026-04-05')).toEqual(['&communicantes C-Pasc1962', '+ &hancigitur H-Pent']);
    expect(listCanonCalls('2026-12-25')).toEqual(['&communicantes C-Nat1962']);
  });

  it('leçons avant la collecte : samedi des Quatre-Temps, mercredi de la 4e semaine de Carême, mercredi saint', () => {
    for (const date of ['2028-09-23', '2026-03-18', '2026-04-01'])
      expect(listOmissions(compose(date)), date).toContain('collect : dominus-vobiscum, ember-lessons');
  });

  it('Rameaux, mardi et mercredi saints 2026 : dialogue omis avant la Passion, expliqué (CR n. 472)', () => {
    for (const date of ['2026-03-29', '2026-03-31', '2026-04-01']) {
      const ordinary = compose(date);
      const items = readPart(ordinary, 'gospel')!.blocks.flatMap((block) => block.items);
      expect(items[0], date).toMatchObject({ item: 'gospel-dialogue', codeNumbers: ['472'] });
      expect(items.slice(1).map((item) => item.kind === 'text' && item.token)).toEqual(['&evangelium']);
      const rules = ordinary.explanation.steps.map((step) => step.ruleId);
      expect(rules, date).toContain('mass.ordinary-gospel-dialogue');
    }
  });

  it('vigile de l’Ascension, 20 mai 2020 : l’explication des propres est gardée', () => {
    const { steps, decisions } = compose('2020-05-20').explanation;
    expect(countBy(steps.map((step) => step.ruleId))).toEqual({ 'commemorations.mass-oration-list': 2 });
    expect(countBy(decisions.map((trace) => trace.decisionId))).toEqual({
      secretPostcommunionCommemorations: 2,
    });
  });

  it('titre du graduel : « Allelúja » jusqu’à la semaine de l’Ascension, « Graduale » après', () => {
    const readTitle = (date: string) => readPart(compose(date), 'gradual')?.title;
    const paschal = readTitle('2026-04-12');
    expect(paschal).not.toBe('Graduale');
    expect(['2026-05-12', '2026-05-16'].map(readTitle)).toEqual([paschal, paschal]);
    expect(['2026-04-07', '2026-05-17', '2026-05-26'].map(readTitle)).toEqual(Array(3).fill('Graduale'));
  });

  it('noms du pape et de l’évêque : au canon de la Vigile pascale, pas dans l’Exsultet ni le Vendredi saint', () => {
    const popeName = { accusative: 'Papaacc', ablative: 'Papaabl' };
    const bishopName = { accusative: 'Episacc', ablative: 'Episabl' };
    /** Dans [Prelude] : nombre de fois où le pape, puis l'évêque, sont nommés, et où « N. » reste. */
    const countNames = (date: string) => {
      const { blocks } = readPart(compose(date, 1, { popeName, bishopName }), 'prelude')!;
      const items = blocks.flatMap((block) => block.items);
      const text = items.map((item) => (item.kind === 'text' ? item.text : '')).join('\n');
      return [/Papaabl/g, /Episabl/g, /\bN\./g].map((name) => text.match(name)?.length ?? 0);
    };
    // Vendredi saint : le pape. Vigile : le pape et l'évêque (Exsultet), l'Évangile, vivants et défunts (canon).
    expect(countNames('2026-04-03')).toEqual([0, 0, 1]);
    expect(countNames('2026-04-04')).toEqual([1, 1, 7]);
  });
});

describe('rubriques montrées : le Mandatum seul change les propres', () => {
  it('chaque messe de 2026 : mêmes sections, sauf l’Évangile du Jeudi saint au soir', () => {
    const changed: string[] = [];
    for (let day = 1; day <= countDaysInYear(2026); day++) {
      const date = convertDayOfYearToDate(2026, day);
      const plan = planMass(date, data, CURRENT);
      for (const { massNumber } of plan.masses) {
        const plain = composeMass(plan, massNumber, data, texts, CURRENT);
        const shown = composeMass(plan, massNumber, data, texts, CURRENT, { showsRubrics: true });
        for (const [index, { section, text }] of plain.sections.entries())
          if (shown.sections[index]!.text !== text)
            changed.push(`${date.month}-${date.day} messe ${massNumber} ${section}`);
      }
    }
    expect(changed).toEqual(['4-2 messe 2 Evangelium']);
  }, 300_000);
});
