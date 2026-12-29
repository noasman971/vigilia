/**
 * Place à reprendre dans un livre, si le réglage « Reprendre là où j'étais » le veut. Sans limite de temps, à la différence de la
 * messe et de l'office : un livre se lit en plusieurs mois. Pur, le stockage en argument.
 */
import type { BookDocument } from '@vigilia/content-schema';
import { loadBookPlace, saveBookPlace, type BookPlace } from '../preferences/book-place.ts';
import type { PreferencesStore } from '../preferences/store.ts';
import { loadSettings } from '../preferences/stored-settings.ts';
import { findChapter } from './book-texts.ts';

/** `null` : livre jamais ouvert, réglage sur « Non », ou chapitre que ce livre n'a pas. */
export function findPlace(store: PreferencesStore, id: string, book: BookDocument): BookPlace | null {
  if (!loadSettings(store).resumeReading) return null;
  const place = loadBookPlace(store, id);
  return place === null || findChapter(book, place.chapter) === null ? null : place;
}

export function keepPlace(store: PreferencesStore, id: string, place: BookPlace): void {
  if (loadSettings(store).resumeReading) saveBookPlace(store, id, place);
}
