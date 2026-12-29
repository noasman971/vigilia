// Vues : ce qu'elles montrent quand un contenu manque, et ce qui change avec le jour et la langue.
import { describe, expect, it } from 'vitest';
import { renderCalendar } from '../src/views/calendar.ts';
import { renderHome } from '../src/views/home.ts';
import { escapeText } from '../src/views/html.ts';
import { makeContent, makeDay, makeMass, makeState } from './support.ts';

const countOf = (html: string, part: string): number => html.split(part).length - 1;

describe('contenu absent', () => {
  it('laisse des rayons à la place des gravures, et aucune image cassée', () => {
    const html = renderHome(makeContent(), makeState(), [makeMass()]);
    expect(html).toContain('class="rayons"');
    expect(html).not.toContain('<img');
    expect(html).not.toMatch(/href="\/(missel|prieres)/);
  });

  it('met le latin à la place du français', () => {
    const html = renderHome(makeContent(), makeState(), [makeMass()]);
    expect(html).toContain('<p lang="la">Textus exempli.</p>');
  });

  it('ne montre aucun jour quand la page est construite', () => {
    const html = renderHome(makeContent(), null);
    expect(html).not.toContain('class="b jour"');
    expect(html).not.toContain('Titulus exempli');
  });
});

describe('contenu présent', () => {
  it('montre l’image, sans changer le code', () => {
    const html = renderHome(makeContent({ files: ['img/elevation.webp'] }), makeState(), [makeMass()]);
    expect(html).toContain('src="/contenu/img/elevation.webp"');
  });

  it('montre le titre français, et garde le latin dans la fiche du calendrier', () => {
    const content = makeContent({ titles: { '2027-01-01': 'Titre d’essai' } });
    const html = renderCalendar(content, makeState());
    expect(html).toContain('<h2><span>Titre d’essai</span></h2><p lang="la"><i>Titulus exempli</i></p>');
  });
});

describe('calendrier', () => {
  it('commence la semaine le lundi, et marque aujourd’hui et le jour choisi', () => {
    const html = renderCalendar(makeContent(), makeState({ day: '2027-01-02' }));
    expect(countOf(html, '<i></i>')).toBe(4);
    expect(html).toMatch(/k1 auj1"[^>]*data-day="2027-01-01" aria-pressed="false" aria-current="date"/);
    expect(html).toMatch(/data-day="2027-01-02" aria-pressed="true"/);
  });

  it('s’arrête aux bornes du calendrier', () => {
    const html = renderCalendar(makeContent(), makeState());
    expect(html).toContain('aria-label="Mois suivant" disabled');
    expect(html).toContain('data-month="2026-12"');
  });

  it('dit combien de messes a le jour', () => {
    const days = [makeDay('2027-01-01', { massCount: 3 })];
    expect(renderCalendar(makeContent({ days }), makeState())).toContain('Lire les 3 messes');
  });
});

describe('texte dans la page', () => {
  it('ne peut pas devenir du code', () => {
    expect(escapeText('<b> & "x"')).toBe('&lt;b> &amp; &quot;x&quot;');
  });
});
