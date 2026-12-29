import { describe, expect, it } from 'vitest';
import { writeServiceTimes } from '../../src/churches/service-times.ts';

describe('writeServiceTimes', () => {
  it.each([
    ['Su 10:30', ['Le dimanche : 10:30']],
    [
      'Mo-Sa 07:15; Su,PH 08:30, 10:30',
      ['Du lundi au samedi : 07:15', 'Le dimanche et les jours fériés : 08:30 et 10:30'],
    ],
    ['Su 10:00, Sa 18:00', ['Le dimanche : 10:00', 'Le samedi : 18:00']],
    [
      'Fr[1] 18:30; Su[2,-1] 17:00-18:00',
      ['Le premier vendredi du mois : 18:30', 'Les deuxième et dernier dimanches du mois : de 17:00 à 18:00'],
    ],
    ['Jul,Aug Su 09:00', ['En juillet et en août, le dimanche : 09:00']],
    ['Apr-Oct Su 09:00', ['D’avril à octobre, le dimanche : 09:00']],
    ['Dec 25 off', ['Le 25 décembre : pas d’office']],
    ['Jul 1-Aug 16 off', ['Du 1er juillet au 16 août : pas d’office']],
    ['easter 10:00', ['À Pâques : 10:00']],
    ['SH Su 09:00', ['Pendant les vacances scolaires, le dimanche : 09:00']],
    ['Su 11:00 "Latin Mass; sung"', ['Le dimanche : 11:00 (« Latin Mass; sung »)']],
    ['Mo-Sa "Se renseigner"', ['Du lundi au samedi : « Se renseigner »']],
  ] as const)('%s', (text, sentences) => {
    expect(writeServiceTimes(text)).toEqual(sentences);
  });

  it.each([
    '',
    'yes',
    '07:15',
    'Su 9:30',
    'Su 25:00',
    'Su 10:75',
    'niedziele: 10:00',
    'Su 10:00 || Sa 18:00',
    'Su 10:00; tous les jours à 7 h',
    'Mar Su[-1]-Oct Su[-1] Mo-Sa 11:00',
    'easter +12 days 10:00',
  ])('ne devine rien : « %s »', (text) => {
    expect(writeServiceTimes(text)).toBeNull();
  });
});
