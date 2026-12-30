/**
 * Textes que les écrans montrent. Les prières et les chapelets sont toujours là : ceux de la bibliothèque, sinon ceux de la
 * base de contenu, en latin. Les autres valent `null` quand la bibliothèque ne les a pas, et ce qui en vit se masque.
 */
import type { TextLookup } from '@vigilia/content-reader';
import { useMemo } from 'react';
import { useContentState } from '../content/content-context';
import { useLibrary } from '../library/library-context';
import { useSettings } from '../preferences/settings-context';
import { readHourGuides } from './hour-guides';
import { chooseLectioBible, getLectioPlan } from './lectio-plan';
import { readMassWords } from './mass-words';
import { completeDevotions, NO_DEVOTIONS, readPublicDevotions } from './public-devotions';
import { completeRosaries, readPublicRosaries } from './public-rosaries';
import { readDayWords, readDevotions, readExamination, readRosaries, type Devotions } from './texts';

/** Prières publiques de chaque base ouverte : lues une fois, pas à chaque écran. */
const publicDevotions = new WeakMap<TextLookup, Devotions>();

function getPublicDevotions(texts: TextLookup): Devotions {
  const known = publicDevotions.get(texts) ?? readPublicDevotions(texts);
  publicDevotions.set(texts, known);
  return known;
}

/** Prières, saints et livres. Sans la bibliothèque : des prières en latin, ni saint ni livre. */
export function useDevotions(): Devotions {
  const library = useLibrary();
  const { state } = useContentState();
  const texts = state.status === 'ready' ? state.content.texts : null;
  return useMemo(
    () =>
      completeDevotions(readDevotions(library), texts === null ? NO_DEVOTIONS : getPublicDevotions(texts)),
    [library, texts],
  );
}

export function useExamination() {
  const library = useLibrary();
  return useMemo(() => readExamination(library), [library]);
}

/** Vrai : cette bibliothèque a une Bible où lire la lectio. Ne lit ni le plan ni un verset : de quoi montrer le lien. */
export function useHasLectio(): boolean {
  const library = useLibrary();
  return library !== null && chooseLectioBible(library) !== null;
}

/** Plan de la lectio divina : celui de la bibliothèque, sinon celui que l'app calcule en lisant la longueur des versets. */
export function useLectioPlan() {
  const library = useLibrary();
  return useMemo(() => getLectioPlan(library), [library]);
}

/** Chapelets, pas à pas. Sans la bibliothèque : le Rosaire en latin, avec le nom de ses mystères. */
export function useRosaries() {
  const library = useLibrary();
  const { rosaryForm } = useSettings().settings;
  return useMemo(
    () => completeRosaries(readRosaries(library), readPublicRosaries(library?.rosary ?? null, rosaryForm)),
    [library, rosaryForm],
  );
}

/** Noms français des jours, verset et évangile de quelques-uns. */
export function useDayWords() {
  const library = useLibrary();
  return useMemo(() => readDayWords(library), [library]);
}

/** Français, gestes et notes de la messe ; `null` : elle est en latin. */
export function useMassWords() {
  const library = useLibrary();
  return useMemo(() => readMassWords(library), [library]);
}

/** Ce qu'est chaque heure de l'office ; `null` : rien ne le propose. */
export function useHourGuides() {
  const library = useLibrary();
  return useMemo(() => readHourGuides(library), [library]);
}
