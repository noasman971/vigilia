// Vues : ce qu'elles montrent quand un contenu manque, et ce qui change avec le jour et la langue.
import { describe, expect, it } from 'vitest';
import { renderCalendar } from '../src/views/calendar.ts';
import { renderHome } from '../src/views/home.ts';
import { escapeText } from '../src/views/html.ts';
import { renderMass, selectMass } from '../src/views/mass.ts';
import { renderPrayer, renderPrayers } from '../src/views/prayers.ts';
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
    expect(renderMass(makeContent(), makeState(), [makeMass()])).toContain('Traduction à fournir.');
  });

  it('ne montre aucun jour quand la page est construite', () => {
    const html = renderHome(makeContent(), null);
    expect(html).not.toContain('class="b jour"');
    expect(html).not.toContain('Titulus exempli');
  });

  it('ne présente aucune messe comme celle d’un jour hors du calendrier', () => {
    const html = renderMass(makeContent(), makeState({ day: '' }), []);
    expect(html).toContain('Il doit être mis à jour');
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

describe('messe', () => {
  const masses = [makeMass({ id: 'a', choice: 'missa prima' }), makeMass({ id: 'b', choice: '2' })];

  it('est la dernière du jour, sauf si on en choisit une autre', () => {
    expect(selectMass(masses, '')?.id).toBe('b');
    expect(selectMass(masses, 'a')?.id).toBe('a');
  });

  it('offre un bouton par messe, en latin quand le nom français manque', () => {
    const html = renderMass(makeContent(), makeState(), masses);
    expect(html).toContain('data-mass="a" aria-pressed="false" lang="la">Missa prima</button>');
    expect(html).toContain('data-mass="b" aria-pressed="true">Messe 2</button>');
  });

  it('suit la langue choisie', () => {
    const translated = [makeMass({ french: { Introitus: [null, 'Texte d’essai'] } })];
    const render = (language: 'both' | 'la' | 'fr') =>
      renderMass(makeContent(), makeState({ language }), translated);
    expect(render('both')).toMatch(/Textus exempli[^]*Texte d’essai/);
    expect(render('la')).not.toContain('Texte d’essai');
    expect(render('fr')).not.toContain('Textus exempli');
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

describe('prières', () => {
  const content = makeContent({
    prayers: {
      groupes: [['Groupe', ['essai', 'absente']]],
      textes: { essai: ['Titre', '℣. Unus. ℟. Duo.', 'Texte français'] },
    },
  });

  it('n’en listent que celles qui existent', () => {
    expect(countOf(renderPrayers(content), '<li>')).toBe(1);
    expect(renderPrayer(content, 'absente', 'both')).toBe('');
  });

  it('mettent chaque répons sur sa ligne', () => {
    expect(renderPrayer(content, 'essai', 'la')).toContain(
      '<span class="red">℣.</span> Unus.<br><span class="red">℟.</span> Duo.',
    );
  });
});

describe('texte dans la page', () => {
  it('ne peut pas devenir du code', () => {
    expect(escapeText('<b> & "x"')).toBe('&lt;b> &amp; &quot;x&quot;');
  });
});
