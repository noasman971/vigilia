// Le courriel d'un horaire faux : assez pour corriger, rien de la personne.
import { expect, it } from 'vitest';
import type { Church } from '../../../src/churches/church-types.ts';
import { writeReportLink } from '../../../src/report/report-address.ts';
import { isOurs, writeTimesReport } from '../../../src/screens/churches/times-report.ts';

const CHURCH: Church = {
  ...{ id: 'p-12', source: 'p', page: 'ember:saint-paul', name: 'Saint-Paul', address: '', town: 'Joliette' },
  ...{ lat: 46, lon: -73, timeZone: 'America/Toronto', isTraditional: false, verified: '2026-12-30' },
  ...{ url: 'https://paroisse.example/confessions', rules: [[64, 960, 1020, 0]] },
};

it('dit l’église, son numéro, ce qui est affiché et ce qui est juste', () => {
  const report = writeTimesReport(CHURCH, { problem: 'wrong', times: ' samedi 15 h ', proof: '' });
  expect(report.subject).toBe('Horaire de confession : Saint-Paul');
  expect(report.body.replaceAll('\u00a0', ' ').split('\n')).toEqual([
    'Église : Saint-Paul, Joliette',
    'Numéro : ember:saint-paul',
    'Ce que l’app montre : Le samedi de 16 h à 17 h',
    'Vu le : 30 décembre 2026',
    'Page : https://paroisse.example/confessions',
    'Problème : Heures fausses',
    'Bonnes heures : samedi 15 h',
  ]);
});

it('le numéro est celui de l’outil, pour une église d’Ember aussi', () => {
  const ember: Church = { ...CHURCH, source: 'e', page: 'mass-times/church/saint-paul/' };
  expect(writeTimesReport(ember, { problem: 'none', times: '', proof: '' }).body).toContain(
    'ember:saint-paul',
  );
  expect(isOurs({ ...CHURCH, source: 'c' }), 'Confessio a son propre lien').toBe(false);
});

it('ouvre un courriel prêt, sans rien envoyer', () => {
  const link = writeReportLink('horaires@vigilia.example', { subject: 'À & B', body: 'une\ndeux' });
  expect(link).toBe('mailto:horaires@vigilia.example?subject=%C3%80%20%26%20B&body=une%0Adeux');
});
