// Gabarits des heures (horas/Ordinarium), sur la base publique (npm run test:contenu ; phase 5, lot L0).
// Exige content/build/public.sqlite.
//
// Lignes que les rubriques de 1960 gardent, lignes vides comprises : `specials` de Divinum Officium les recopie.
// Il lit les gabarits par `getordinarium` (web/cgi-bin/horas/horas.pl, l. 587-610) : `do_read`, puis
// `process_conditional_lines`. Listes écrites depuis la sortie de ce code, exécuté le 24 décembre 2026 : une seule
// suite par gabarit, chaque jour de 2020 à 2050. « #Prelude » et la ligne vide que `getordinarium` ajoute en tête
// n'y sont pas.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { createTextLookup } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import { processConditionalLines } from '@vigilia/liturgy-engine';

const PUBLIC_DATABASE_PATH = fileURLToPath(new URL('../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(
    `Base publique absente : ${PUBLIC_DATABASE_PATH}.\n` +
      'Lance « npm run contenu:sources » puis « npm run contenu:construire » à la racine du dépôt.',
  );
}

const database = openContentDatabase(PUBLIC_DATABASE_PATH);
afterAll(() => database.close());
const texts = createTextLookup(database.rows);

/** Lignes gardées en 1960, dans l'ordre ; `''` est une ligne vide. « Minor » sert à tierce, sexte et none. */
const LINES_1960: Record<string, string[]> = {
  Matutinum: [
    '',
    '#Incipit',
    '$Domine labia ',
    '&Deus_in_adjutorium',
    '&Alleluia',
    '',
    '#Invitatorium',
    '',
    '#Hymnus',
    '',
    '#Psalmi cum lectionibus',
    '',
    '$rubrica Matutinum',
    '',
    '#Oratio',
    '',
    '',
    '#Conclusio',
    '&Dominus_vobiscum',
    '&Benedicamus_Domino',
    '$Fidelium animae',
  ],
  Laudes: [
    '',
    '#Incipit',
    '&Deus_in_adjutorium',
    '&Alleluia',
    '',
    '',
    '#Psalmi',
    '',
    '#Capitulum Hymnus Versus',
    '',
    '#Canticum: Benedictus',
    '',
    '#Preces Feriales',
    '',
    '#Oratio',
    '',
    '',
    '#Conclusio',
    '&Dominus_vobiscum',
    '&Benedicamus_Domino',
    '$Fidelium animae',
    '',
  ],
  Prima: [
    '',
    '#Incipit',
    '$Deus in adjutorium',
    '&Alleluia',
    '',
    '#Hymnus',
    '',
    '#Psalmi',
    '',
    '#Capitulum Responsorium Versus',
    '',
    '',
    '#Oratio',
    '&Dominus_vobiscum',
    '$Oremus',
    '$oratio_Domine',
    '$Per Dominum',
    '&Dominus_vobiscum',
    '&Benedicamus_Domino',
    '',
    '#Martyrologium',
    '',
    '#De Officio Capituli',
    '$Deus in adjutorium iij',
    '&Gloria',
    '$Kyrie',
    '$rubrica Pater secreto',
    '$Pater noster Et',
    '$respice',
    '&Gloria',
    '$Oremus',
    '$dirigere',
    '$Amen',
    '',
    '#Lectio brevis',
    '',
    '#Conclusio',
    '$Adjutorium nostrum',
    '$Benedicite',
    '$benedictio Prima2',
    '$Amen',
    '',
  ],
  Minor: [
    '',
    '#Incipit',
    '$Deus in adjutorium',
    '&Alleluia',
    '',
    '#Hymnus',
    '',
    '#Psalmi',
    '',
    '#Capitulum Responsorium Versus',
    '',
    '#Oratio',
    '',
    '#Conclusio',
    '&Dominus_vobiscum',
    '&Benedicamus_Domino',
    '$Fidelium animae',
    '',
  ],
  Vespera: [
    '',
    '#Incipit',
    '&Deus_in_adjutorium',
    '&Alleluia',
    '',
    '#Psalmi',
    '',
    '#Capitulum Hymnus Versus',
    '',
    '#Canticum: Magnificat',
    '',
    '#Preces Feriales',
    '',
    '#Oratio',
    '',
    '',
    '#Conclusio',
    '&Dominus_vobiscum',
    '&Benedicamus_Domino',
    '$Fidelium animae',
    '',
  ],
  Completorium: [
    '#Incipit',
    '$benedictio Completorium',
    '$Amen',
    '',
    '#Lectio brevis',
    '',
    '$Adjutorium nostrum',
    '$rubrica examen',
    '$Pater noster',
    '$Confiteor',
    '$Misereatur',
    '$Indulgentiam',
    '$Converte nos',
    '',
    '$Deus in adjutorium',
    '&Alleluia',
    '',
    '#Psalmi',
    '',
    '#Hymnus',
    '',
    '#Capitulum Responsorium Versus',
    '',
    '',
    '#Canticum: Nunc dimittis',
    '',
    '#Oratio',
    '&Dominus_vobiscum',
    '$Oremus',
    '$oratio_Visita',
    '$Per Dominum',
    '',
    '#Conclusio',
    '&Dominus_vobiscum',
    '&Benedicamus_Domino',
    '$benedictio Completorium Final',
    '$Amen',
    '',
    '#Antiphona finalis',
    '',
    '',
    '',
  ],
};

/** Lignes d'un gabarit, telles que la base les garde. */
function readTemplate(hour: string): string[] {
  const variants = texts.findVariants('horas', `Ordinarium/${hour}`, '__preamble', 'la');
  expect(variants).toHaveLength(1);
  return variants[0]!.text.split('\n');
}

describe('gabarits des heures en 1960', () => {
  test.each(Object.entries(LINES_1960))('%s : suite des lignes gardées', (hour, expected) => {
    const result = processConditionalLines(readTemplate(hour), { subjects: { tempore: 'post Pentecosten' } });
    expect(result.lines).toEqual(expected);
    expect(result.isDayDependent).toBe(false);
  });

  test('le jour n’y change aucune ligne écrite : deux conditions l’interrogent', () => {
    // Prime : « (numquam omittitur) », jamais vraie. Complies : « (sed Vigilia Paschalis omittitur) ».
    for (const [hour, expected] of Object.entries(LINES_1960)) {
      const result = processConditionalLines(readTemplate(hour));
      expect(result.isDayDependent, hour).toBe(hour === 'Prima' || hour === 'Completorium');
      expect(result.lines, hour).toEqual(expected);
    }
    // « Vigilia Paschalis » n'ôte qu'une ligne vide, à la fin, comme chez Divinum Officium : 1960 a déjà ôté le
    // bloc qu'elle vise. Aucun soir de 2020 à 2050 n'a ce temps.
    const vigil = processConditionalLines(readTemplate('Completorium'), {
      subjects: { tempore: 'Vigilia Paschalis' },
    });
    expect(LINES_1960.Completorium!.at(-1)).toBe('');
    expect(vigil.lines).toEqual(LINES_1960.Completorium!.slice(0, -1));
  });
});
