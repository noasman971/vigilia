// Le diocèse d'un point, et ce que le canon en tire. Diocèses inventés.
import type { DioceseLimits, StoredDiocese } from '@vigilia/content-schema';
import { describe, expect, it } from 'vitest';
import { findChosenBishop, resolveCanonPeople } from '../../src/dioceses/canon-people.ts';
import {
  findBishop,
  readDioceseLimits,
  readDioceses,
  searchDioceses,
  shortenDioceseName,
} from '../../src/dioceses/diocese-library.ts';
import { findDiocese } from '../../src/dioceses/find-diocese.ts';
import { REIGNING_POPE } from '../../src/preferences/settings.ts';

/** Deux carrés d'un degré côte à côte, un trou au milieu du premier, et un petit pays dans ce trou. */
const LIMITS: DioceseLimits = {
  date: '2026-12-29',
  dioceses: [
    { id: 'ouest', lines: [0, 1, 3] },
    { id: 'est', lines: [1, 2] },
  ],
  lines: [
    [490_000, 10_000, 0, -10_000, -10_000, 0, 0, 10_000],
    [480_000, 10_000, 10_000, 0],
    [490_000, 10_000, 0, 10_000, -10_000, 0, 0, -10_000],
    [484_000, 4_000, 2_000, 0, 0, 2_000, -2_000, 0, 0, -2_000],
  ],
};
const find = (lat: number, lon: number) => findDiocese(LIMITS, { lat, lon });

describe('findDiocese', () => {
  it('trouve le diocèse de chaque côté de la frontière commune', () => {
    expect(find(48.2, 0.2)).toBe('ouest');
    expect(find(48.8, 0.99)).toBe('ouest');
    expect(find(48.8, 1.01)).toBe('est');
    expect(find(48.01, 1.9)).toBe('est');
  });

  it('ne compte pas deux fois un sommet à la hauteur du point', () => {
    expect(find(48.4, 0.2)).toBe('ouest');
    expect(find(48.6, 0.2)).toBe('ouest');
    expect(find(48.6, 0.9)).toBe('ouest');
  });

  it('rattache un point tout proche, et lui seul, à la limite la plus proche', () => {
    expect(find(49.001, 1.5)).toBe('est');
    expect(find(49.002, 1.5)).toBeNull();
    // Dans le trou, à 220 m puis à 110 m de son bord.
    expect(find(48.5, 0.403)).toBeNull();
    expect(find(48.5, 0.4015)).toBe('ouest');
    expect(find(-33.9, 151.2)).toBeNull();
    // Au coin nord-est, à 100 m en diagonale, puis à 180 m : chaque bout de segment est tout près.
    expect(find(49.0006, 2.001)).toBe('est');
    expect(find(49.0012, 2.0017)).toBeNull();
  });

  it('rattache un îlot que la simplification a réduit à un point', () => {
    const islet: DioceseLimits = {
      date: '2026-12-29',
      dioceses: [{ id: 'ilot', lines: [0] }],
      lines: [[485_000, -45_000]],
    };
    expect(findDiocese(islet, { lat: 48.501, lon: -4.5 })).toBe('ilot');
    expect(findDiocese(islet, { lat: 48.502, lon: -4.5 })).toBeNull();
  });
});

const diocese = (id: string, name: string, bishop: StoredDiocese['bishop'] = null): StoredDiocese => ({
  ...{ id, name },
  bishop,
});
const LATIN = { accusative: 'Nomen', ablative: 'Nomine' };
const DIOCESES = [
  diocese('ici', 'Diocèse d’Évry-Essai', { name: 'Prénom Un', french: 'Prénom', latin: LATIN }),
  diocese('port', 'Diocèse du Havre-Essai', { name: 'Autre Deux', french: 'Autre', latin: null }),
  diocese('demain', 'Archidiocèse de Demain', {
    ...{ name: 'Nouveau Trois', french: 'Nouveau', latin: LATIN },
    from: '2027-02-20',
  }),
  diocese('vide', 'Diocèse de Vide'),
];
const TODAY = '2026-12-29';

describe('évêque du diocèse', () => {
  it('ne gouverne que du jour où il prend possession de son siège', () => {
    expect(findBishop(DIOCESES[2]!, '2027-02-19')).toBeNull();
    expect(findBishop(DIOCESES[2]!, '2027-02-20')?.name).toBe('Nouveau Trois');
  });

  const settings = { popeName: REIGNING_POPE.latin, bishopName: { accusative: '', ablative: '' } };
  const resolve = (dioceseId: string | null, more = {}) =>
    resolveCanonPeople({ ...settings, dioceseId, ...more }, DIOCESES, TODAY);

  it('donne son prénom au français, et au latin s’il est relu', () => {
    expect(resolve('ici')).toMatchObject({ bishopName: LATIN, bishopFrench: 'Prénom' });
    expect(resolve('port')).toMatchObject({ bishopName: { ablative: '' }, bishopFrench: 'Autre' });
  });

  it.each([null, 'inconnu', 'vide', 'demain'])('%s : personne, « N. » reste', (dioceseId) => {
    expect(resolve(dioceseId)).toMatchObject({ bishopName: { ablative: '' }, bishopFrench: null });
    expect(findChosenBishop({ dioceseId }, DIOCESES, TODAY)).toBeNull();
  });

  it('un nom saisi à la main l’emporte, même à moitié, et n’a pas de forme française', () => {
    const bishopName = { accusative: 'Alterum', ablative: '' };
    expect(resolve('ici', { bishopName })).toMatchObject({ bishopName, bishopFrench: null });
  });
});

describe('liste des diocèses', () => {
  it('range par nom, et cherche un diocèse ou son évêque sans accents', () => {
    const search = (typed: string) => searchDioceses(DIOCESES, typed, TODAY).map(({ id }) => id);
    expect(search('')).toEqual(['demain', 'ici', 'port', 'vide']);
    expect(search('evry essai')).toEqual(['ici']);
    expect(search('deux')).toEqual(['port']);
    // Tout ce que la liste montre se cherche : le nom court, et « Mgr ».
    expect(search('Le Havre-Essai')).toEqual(['port']);
    expect(search('Mgr Un')).toEqual(['ici']);
    // Pas encore en place : son nom ne se cherche pas.
    expect(search('nouveau')).toEqual([]);
  });

  it('raccourcit les noms', () => {
    const names = ['Diocèse de Pontoise', 'Diocèse d’Angers', 'Archidiocèse du Mans', 'Diocèse des Essais'];
    expect(names.map(shortenDioceseName)).toEqual(['Pontoise', 'Angers', 'Le Mans', 'Les Essais']);
  });

  it('sans bibliothèque, ou avec un document abîmé : rien', () => {
    expect(readDioceses(null)).toEqual([]);
    expect(readDioceses({ readDocument: () => ({ dioceses: 3 }) })).toEqual([]);
    expect(readDioceseLimits({ readDocument: () => null })).toBeNull();
  });
});
