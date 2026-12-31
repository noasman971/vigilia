import { describe, expect, it, test } from 'vitest';
import { findMentions } from '../src/mention-finder.ts';
import { readLines } from '../src/page-text.ts';
import { readTimes } from '../src/time-reader.ts';
import type { TimeRule } from '../src/types.ts';

const [SUNDAY, , TUESDAY, WEDNESDAY, THURSDAY, FRIDAY, SATURDAY] = [1, 2, 4, 8, 16, 32, 64] as const;
const at = (hour: number, minutes = 0): number => hour * 60 + minutes;
const readLine = (text: string) => findMentions([{ text, isHeading: false }]);

const CASES: readonly (readonly [text: string, rules: readonly TimeRule[]])[] = [
  ['Confessions : samedi de 16 h à 17 h', [[SATURDAY, at(16), at(17), 0]]],
  [
    'Confession le samedi de 15h30 à 16h45 et le dimanche à 9h',
    [
      [SATURDAY, at(15, 30), at(16, 45), 0],
      [SUNDAY, at(9), 0, 0],
    ],
  ],
  ['Confessions du lundi au vendredi de 11h à 12h', [[62, at(11), at(12), 0]]],
  ['Confessions : mardi et jeudi, 17:15 - 18:00', [[TUESDAY | THURSDAY, at(17, 15), at(18), 0]]],
  ['Confessions : premier vendredi du mois de 19 h à 20 h', [[FRIDAY, at(19), at(20), 1]]],
  ['Confessions tous les jours de 10h à midi', [[127, at(10), at(12), 0]]],
  ['Confessions: Saturday 3:00 - 4:30 pm', [[SATURDAY, at(15), at(16, 30), 0]]],
  ['Confessions Saturdays 11 am to 1 pm', [[SATURDAY, at(11), at(13), 0]]],
  ['Reconciliation: Monday through Friday 7:30 am - 8:00 am', [[62, at(7, 30), at(8), 0]]],
  ['Confesiones: sábados de 18:00 a 19:00 hs', [[SATURDAY, at(18), at(19), 0]]],
  ['Confissões: terça a sexta-feira das 15h às 17h', [[60, at(15), at(17), 0]]],
  ['Confessioni: sabato dalle 16.30 alle 18.00', [[SATURDAY, at(16, 30), at(18), 0]]],
  ['Beichtgelegenheit: Samstag 17.00 bis 17.45 Uhr', [[SATURDAY, at(17), at(17, 45), 0]]],
  ['Samedi : confessions de 16h à 16h45, messe à 17h', [[SATURDAY, at(16), at(16, 45), 0]]],
  ['Confessioni: sabato dalle ore 17.00 alle ore 18.00', [[SATURDAY, at(17), at(18), 0]]],
  ['Confessioni: venerdì dalle 15,30 alle 17,00', [[FRIDAY, at(15, 30), at(17), 0]]],
  ['Confessions Saturday 10.30am -11:30am', [[SATURDAY, at(10, 30), at(11, 30), 0]]],
  ['Confessions every day between 2.30pm and 3.00pm', [[127, at(14, 30), at(15), 0]]],
  ['Confessions le samedi entre 16h et 17h', [[SATURDAY, at(16), at(17), 0]]],
  ['Confesiones: sábados entre las 5 pm y las 6 pm', [[SATURDAY, at(17), at(18), 0]]],
  ['Messe le dimanche à 10h. Confessions le samedi de 14h à 15h', [[SATURDAY, at(14), at(15), 0]]],
  [
    'Confessions: 2nd & 4th Sundays 9:30 - 10:00am',
    [
      [SUNDAY, at(9, 30), at(10), 2],
      [SUNDAY, at(9, 30), at(10), 4],
    ],
  ],
  [
    'Confissões: terça, quarta e sexta-feira das 18h às 19h',
    [[TUESDAY | WEDNESDAY | FRIDAY, at(18), at(19), 0]],
  ],
  [
    'Confessions de 7h30 à 8h20 le mardi, jeudi et vendredi',
    [[TUESDAY | THURSDAY | FRIDAY, at(7, 30), at(8, 20), 0]],
  ],
  ['Confessions: 3:30 PM to 4:15 PM every Sunday', [[SUNDAY, at(15, 30), at(16, 15), 0]]],
  ['Confession, chaque jour du lundi au vendredi de 16h à 17h', [[62, at(16), at(17), 0]]],
  ['Reconciliation: Saturday 11.30 - 12.00 noon', [[SATURDAY, at(11, 30), at(12), 0]]],
  ['Spowiedź: sobota 17:00 - 18:00', [[SATURDAY, at(17), at(18), 0]]],
  ['Gyóntatás: szombat 17:00 - 18:00', [[SATURDAY, at(17), at(18), 0]]],
  ['Biechthoren: zaterdag van 16.00 tot 17.00 uur', [[SATURDAY, at(16), at(17), 0]]],
  ['Confessions: dissabte de 18:00 a 19:00', [[SATURDAY, at(18), at(19), 0]]],
];

describe('les horaires, dans dix langues', () => {
  test.each(CASES)('%s', (text, rules) => {
    expect(readLine(text).map((mention) => mention.rules)).toEqual([rules]);
  });
});

describe('ce que l’on prend, et ce que l’on laisse', () => {
  it('un titre suivi d’un tableau s’arrête au service suivant', () => {
    const lines = readLines(
      `<h2>Confessions</h2><table><tr><td>Mercredi</td><td>18h - 18h45</td></tr><tr><td>Samedi</td><td>10h - 11h30</td></tr></table>
       <h2>Messes</h2><p>Dimanche 10h30</p>`,
    );
    expect(findMentions(lines).map(({ rules }) => rules)).toEqual([
      [
        [WEDNESDAY, at(18), at(18, 45), 0],
        [SATURDAY, at(10), at(11, 30), 0],
      ],
    ]);
  });

  it('jamais les heures de messe ni de bureau', () => {
    const page = '<h2>Messes</h2><p>Samedi 17h, dimanche 10h</p><p>Bureau : lundi 9h à 12h</p>';
    expect(findMentions(readLines(page))).toEqual([]);
    expect(readLine('Le sacrement de la réconciliation nous rend la paix.')).toEqual([]);
  });

  it('ce qui est relatif ou incertain est signalé, pas deviné', () => {
    expect(readTimes('30 minutes avant la messe').rules).toEqual([]);
    expect(readTimes('30 minutes avant la messe').doubts).toContain('heure donnée par rapport à la messe');
    expect(readTimes('de 16h à 17h').doubts).toContain('jour manquant');
    expect(readTimes('samedi 16h à 17h, sauf en juillet').doubts).toContain('exception');
    expect(readTimes('Saturday 3:30 to 4:30').rules).toEqual([[SATURDAY, at(15, 30), at(16, 30), 0]]);
    expect(readTimes('Saturday 6:00 to 7:00').doubts).toContain('matin ou soir ?');
    expect(readTimes('samedi sur rendez-vous').doubts).toContain('sur rendez-vous');
    expect(readTimes('samedi, salle 12').rules).toEqual([]);
  });

  it('une plage d’heures n’est pas un téléphone', () => {
    expect(readLine('Beichte Samstag 16.30-17.30 Uhr')[0]?.text).toMatch(/16.30 - 17.30/u);
  });

  it('ni téléphone, ni courriel, ni nom de prêtre', () => {
    const line =
      'Confessions samedi 16h à 17h avec l’abbé Jean Exemple, 555 010-1234, curé@paroisse.example ou cure@paroisse.example';
    expect(readLine(line)[0]?.text).not.toMatch(/010|Exemple|cure@/u);
  });

  it('ce qui suit les heures ne les brouille pas, sauf si cela y change quelque chose', () => {
    const page = '<h2>Confessions</h2><p>Sat 4:45-5.15</p><p>56 Greystone Road</p><p>View Map</p>';
    const [mention] = findMentions(readLines(page));
    expect(mention?.rules).toEqual([[SATURDAY, at(16, 45), at(17, 15), 0]]);
    expect(mention?.text).not.toMatch(/Greystone/u);
    for (const text of [
      'Sauf en juillet',
      'Only in Advent',
      'Relâche en janvier',
      'Fermé jusqu’à nouvel ordre',
    ]) {
      const [kept] = findMentions(readLines(`<h2>Confessions</h2><p>Samedi 16h à 17h</p><p>${text}</p>`));
      expect(kept?.text).toContain(text);
    }
  });

  it('les confessions entre parenthèses, après l’heure de la messe', () => {
    expect(readLine('Sunday 8:00 am (Confessions 7:30 am)')[0]?.rules).toEqual([[SUNDAY, at(7, 30), 0, 0]]);
    expect(readLine('Saturday 4:30 pm (Confessions 3:45-4:15 pm), 6:00 pm (Spanish)')[0]?.rules).toEqual([
      [SATURDAY, at(15, 45), at(16, 15), 0],
    ]);
  });
});
