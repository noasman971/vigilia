import { describe, expect, it, test } from 'vitest';
import { isAnnouncement } from '../src/announcement.ts';
import { listDoubts } from '../src/certainty.ts';
import { listWords } from '../src/fold.ts';
import { findMentions } from '../src/mention-finder.ts';
import { readLines } from '../src/page-text.ts';

const PAGE = 'https://paroisse.example/horaires';

function judge(html: string, url = PAGE, names = ''): readonly string[] {
  const [mention] = findMentions(readLines(html));
  return mention === undefined ? ['rien trouvé'] : listDoubts(mention, url, listWords(names));
}

describe('l’horaire sort seul quand chaque mot est compris', () => {
  test.each([
    'Confessions : samedi de 16h à 17h',
    'Confessions le samedi 14h-16h',
    'Confessions le samedi 14-16h',
    'Confessions : premier vendredi du mois de 19 h à 20 h',
    'Confessions: Saturday 3:00 - 4:30 pm',
    'Confesiones: sábados de 18:00 a 19:00 hs',
    'Confissões no sábado das 15h às 17h',
    'Confessioni: sabato dalle 16.30 alle 18.00',
    'Beichtgelegenheit: Samstag 17.00 bis 17.45 Uhr',
    'Samedi : confessions de 16h à 16h45, messe à 17h',
    'Confessions : premier et troisième samedi du mois de 16h à 17h',
    'Confissões: terça, quarta e sexta-feira das 18h às 19h',
    'Confession Schedule: Saturday 4:00 PM or by appt.',
    'RECONCILIATION: Saturday: 3:00pm ~ 3:45pm',
    'CONFESSIONS Sat 16.15 - 16.50, Sun 08.15 - 08.50',
    'Adoration et confessions : vendredi 9h15 à 10h',
    'Reconciliation: Saturday 3:15 pm to 3:45 pm, First Friday of the Month 9:00 am - 10:45 am',
    'Adoração ao Santíssimo e Confissões: Terça-feira à sábado: 09h às 11h',
    'Reconciliation: Every Saturday 5:00 - 5:30pm or by appointment. Contact one of the Priests.',
    'Confissão: Quarta-feira das 14h às 17h (com senha por ordem de chegada)',
    'Confessions are held every Saturday between 4:00 - 4:45 pm',
    'Confissões e Aconselhamento espiritual: Quinta e Sexta: das 17h às 19h',
    'Zur Beichte haben Sie täglich von 14:30 bis 16:00 Uhr Gelegenheit.',
    'Spowiedź: sobota 17:00 - 18:00',
    'Gyóntatás: szombat 17:00 - 18:00',
    'Confessions: Saturday 3:00 to 4:00 pm or by appointment',
    'Confessioni: ogni sabato dalle 11.15 alle 12.15 oppure su richiesta',
  ])('%s', (text) => expect(judge(`<p>${text}</p>`)).toEqual([]));
});

describe('au moindre doute, l’app renvoie au site', () => {
  test.each([
    'Pas de confession le samedi de 16h à 17h',
    'No confessions Saturday 4:00 pm to 5:00 pm',
    'No hay confesiones los sábados de 18:00 a 19:00',
    'Kein Beichtgelegenheit Samstag 17.00 bis 17.45 Uhr',
    'Les confessions du samedi de 16h à 17h sont annulées',
    'Confessions samedi 19 décembre de 14h à 16h',
    'Confessions samedi 14 de 16h à 17h',
    'Samedi 14 : confessions de 16h à 17h',
    'Confessions ce samedi de 14h à 16h',
    'Confessions 2023 : samedi de 16h à 17h',
    'Confession des enfants mercredi de 16h à 17h',
    'Confessions le samedi 14h-16h à l’église Saint-Paul',
    'Confessions Saturday 9:00 am, 10:00 am',
    'Confessions un samedi sur deux de 16h à 17h',
    'Confessions : premier samedi et troisième dimanche du mois à 16h',
    'Confissões: segunda e quarta segunda-feira às 16h',
    'Confessions le samedi du mois à 16h',
    'Confessions samedi ou dimanche à 16h',
    'Confessions Saturday 7:00 to 8:00',
    'Confissões: no primeiro sábado de cada mês até às 12h',
    'Beichte: Samstag, 14.01.2027, 17:00 bis 17:30',
    'Beichte: Samstag, 14.01., 17:00 bis 17:30',
    'Reconciliation: Saturdays 4:30 - 5:00 p.m. on request.',
    'Spowiedź na pierwszy piątek (we czwartek od 17.30 lub piątek od 16.30)',
    'Confessions Saturday 5:00 - 5:30pm. Contact the priest only.',
    'Adoration jeudi de 9h à 18h. Confession pendant l’adoration',
    'Confessions samedi 16h à 17h (sauf 1er samedi)',
    'Confessions tous les jours de 6h à 22h',
    'Confessions samedi de 9h à 10h sur rendez-vous',
    'Confessions sur rendez-vous',
    'Confessions de 16h à 17h ; samedi',
    'Confessions: Wednesdays 10.15 - 10.45 am, Saturdays:',
  ])('%s', (text) => expect(judge(`<p>${text}</p>`)).not.toEqual([]));

  it('un article daté, ou un titre de période', () => {
    const text = '<p>Confessions : samedi de 16h à 17h</p>';
    expect(judge(text, 'https://p.example/2023/04/confessions')).not.toEqual([]);
    expect(judge(text, 'https://p.example/actualites/confessions')).not.toEqual([]);
    expect(judge(`<h2>Semaine sainte</h2>${text}`)).not.toEqual([]);
  });

  it('« sur rendez-vous » en plus des heures ne les annule pas, « seulement » si', () => {
    expect(judge('<h3>Confession</h3><p>Samedi de 9h à 10h30.</p><p>En tout temps sur demande.</p>')).toEqual(
      [],
    );
    expect(judge('<h3>Confessions</h3><p>Saturday 3:30 PM</p><p>By appointment only</p>')).not.toEqual([]);
  });

  it('le nom de l’église se lit à côté des heures ; celui d’une autre, non', () => {
    const html = '<h2>Confessions</h2><p>Saturday 9:30 am - 11:00 am, St. Patrick Church</p>';
    expect(judge(html, PAGE, 'St. Patrick Boston')).toEqual([]);
    expect(judge(html, PAGE, 'Mount Carmel')).not.toEqual([]);
    const elsewhere = '<h2>Confessions</h2><p>à la Cathédrale : le mercredi de 17h30 à 18h30</p>';
    expect(judge(elsewhere, PAGE, 'Saint Jacques Reims')).not.toEqual([]);
    const lady = '<h2>Confessions</h2><p>Samedi de 16h à 17h, à Notre-Dame</p>';
    expect(judge(lady, PAGE, 'Saint-Paul Laval')).not.toEqual([]);
    expect(judge(lady, PAGE, 'Our Lady Laval')).toEqual([]);
    const mother = '<p>Confissões: quarta-feira de 8h às 11h, na Igreja Matriz</p>';
    expect(judge(mother, PAGE, 'Capela da Penha')).not.toEqual([]);
    expect(judge(mother, PAGE, 'Paróquia da Penha')).toEqual([]);
    expect(judge(elsewhere, PAGE, 'Cathédrale Notre-Dame Reims')).toEqual([]);
  });
});

describe('la page à laquelle l’app renvoie annonce vraiment des confessions', () => {
  const announces = (text: string, doubts: readonly string[] = []) => isAnnouncement(text, doubts, 2026);

  test.each([
    'Confessions samedi à 16h, sauf en été',
    'Spowiedź: dni powszednie, niedziela, 15 min. przed Mszą Św.',
    'Confessions sur rendez-vous',
    'Horaires 2026 : confessions le samedi à 16h',
  ])('oui : %s', (text) => expect(announces(text)).toBe(true));

  test.each([
    'Confessions, Matrimoni, Organismi, Diaconia',
    'Je me confesse à Dieu tout-puissant (Ps 9, 2)',
    'HOLY WEEK 2022: confessions Friday 6 pm',
  ])('non : %s', (text) => expect(announces(text)).toBe(false));

  it('ni une annonce datée', () => {
    expect(announces('Confessions vendredi 20 décembre à 18h', ['date particulière'])).toBe(false);
  });
});
