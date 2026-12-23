// Parties que la règle ajoute à l'Ordo, sur la base publique : [Prelude] (Chandeleur, Cendres, Rameaux,
// messe chrismale ; « Full text » des vendredi et samedi saints) et [Post Missam] (Jeudi saint, messe in
// Cena Domini). Toutes les messes de 2020-2050, sous les réglages par défaut : formulaires qui les
// demandent, nombre de messes, texte entier. Longueurs et empreintes relevées le 23 décembre 2026 dans la
// sortie de l'oracle (sections `Prelude` et `PostMissam`, blancs de fin ôtés), jamais les textes : elles
// changent avec le commit épinglé de Divinum Officium. Exige content/build/public.sqlite
// (npm run test:contenu).
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, expect, test } from 'vitest';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  composeMass,
  convertDayOfYearToDate,
  countDaysInYear,
  parseEngineSettings,
  planMass,
  type ComposedMass,
  type ComposedPart,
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
const settings = parseEngineSettings({ policy: 'current' });

/** Formulaire et partie : messes en 2020-2050, sections de l'Ordo, longueur et empreinte du texte. */
const EXPECTED_PARTS: Readonly<Record<string, readonly [number, number, number, string]>> = {
  'messe 1, Sancti/02-02 [Prelude]': [
    29,
    10,
    7298,
    'f20d8dad53b690927528f24797364dfc6cfea10b90231185b443cbc218b333a1',
  ],
  'messe 1, Sancti/02-02-quadp [Prelude]': [
    2,
    10,
    7298,
    'f20d8dad53b690927528f24797364dfc6cfea10b90231185b443cbc218b333a1',
  ],
  'messe 1, Tempora/Quadp3-3 [Prelude]': [
    31,
    10,
    4422,
    'd50df8c0c457020f64729239a67cb1383ae148fe951929e22681337bff01ee1a',
  ],
  'messe 1, Tempora/Quad6-0r [Prelude]': [
    31,
    10,
    13539,
    'fe40fd7c4a71b09daf5c3f194f2b316593b7678c13e9921e36a4572504dd668c',
  ],
  'messe 1, Tempora/Quad6-4rm1 [Prelude]': [
    31,
    10,
    138,
    '83fc7f36c39952ea9bbbd77209c486a56b7753c8e73fe1f044be6afdf25f2263',
  ],
  'messe 2, Tempora/Quad6-4rm2 [Post Missam]': [
    31,
    10,
    7327,
    '949576526184034d27d3b1c1f4dca4f8b9de9650b4d76876eb347a5e769db7ca',
  ],
  'messe 1, Tempora/Quad6-5r [Prelude]': [
    31,
    0,
    42599,
    'ba65df52ffd1f76afeecfab1c02b29269b9fb7de1cd8f536a1e01108b88a3d77',
  ],
  'messe 1, Tempora/Quad6-6r [Prelude]': [
    31,
    0,
    69581,
    '01592e7a9f445bfce82c5a66ad547128d87d465b78e6367b6718ee47c1251933',
  ],
};

/** Parties ajoutées d'une messe composée. */
function listParts(composed: ComposedMass): ComposedPart[] {
  return [composed.prelude, composed.postMissam].filter((part) => part !== null);
}

test('2020-2050 : formulaires, nombre de messes, textes et sources des parties ajoutées', () => {
  const found: Record<string, [number, number, number, string]> = {};
  const problems: string[] = [];
  for (let year = 2020; year <= 2050; year++) {
    for (let dayOfYear = 1; dayOfYear <= countDaysInYear(year); dayOfYear++) {
      const plan = planMass(convertDayOfYearToDate(year, dayOfYear), data, settings);
      for (const { massNumber, addedParts, file } of plan.masses) {
        // Une messe sans partie annoncée n'est pas composée : son `null` est gardé sans base.
        if (addedParts.length === 0) continue;
        const composed = composeMass(plan, massNumber, data, texts, settings);
        const parts = listParts(composed);
        expect(parts.map((part) => part.section)).toEqual(addedParts);
        for (const part of parts) {
          const key = `messe ${massNumber}, ${file} [${part.section}]`;
          const text = part.text.trimEnd();
          const hash = createHash('sha256').update(text, 'utf8').digest('hex');
          const known = (found[key] ??= [0, composed.sections.length, text.length, hash]);
          known[0] += 1;
          if (known[1] !== composed.sections.length || known[3] !== hash)
            problems.push(`${key} : texte ou nombre de sections différent en ${year}`);
          const source = { domain: 'missa', file, section: part.section, variantCondition: '' };
          expect(part.sources).toEqual([source]);
        }
      }
    }
  }
  expect(problems).toEqual([]);
  expect(found).toEqual(EXPECTED_PARTS);
  const count = (isFullText: boolean) =>
    Object.values(found)
      .filter(([, sections]) => (sections === 0) === isFullText)
      .reduce((sum, [masses]) => sum + masses, 0);
  expect([count(true), count(false)]).toEqual([62, 155]);
}, 180_000);
