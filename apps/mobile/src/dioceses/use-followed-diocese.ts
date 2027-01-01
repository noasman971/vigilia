import { useIsFocused } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';
import { AppState } from 'react-native';
import { useLibrary } from '../library/library-context';
import type { Library } from '../library/library-types';
import { useSettingControls } from '../preferences/settings-context';
import { readPositionPermission } from '../screens/churches/position-permission';
import { say } from '../ui/brief-notice';
import { isTyped } from './canon-people';
import { readDioceseLimits, readDioceses } from './diocese-library';
import { explainPosition, POSITION_WORDS } from './explain-position';
import { locateDiocese, type DioceseAnswer } from './locate-diocese';

/** On ne change pas de diocèse d'une page à l'autre : une recherche sert ce temps-là. */
const FRESH_MS = 30 * 60_000;
const NOTICE_MS = 4000;
let lastSearch = -Infinity;

/** Oublie la dernière recherche : la prochaine ouverture en refait une. À appeler quand les réglages sont effacés ou restaurés. */
export const forgetDioceseSearch = (): void => void (lastSearch = -Infinity);

/** `declined` : la personne n'a pas voulu, avant même que le téléphone pose sa question. */
type FollowAnswer = DioceseAnswer | { readonly status: 'declined' };

async function searchDiocese(library: Library | null): Promise<FollowAnswer> {
  const permission = await readPositionPermission();
  if (permission === 'refused') return { status: 'refused' };
  if (permission === 'unasked' && !(await explainPosition())) return { status: 'declined' };
  const limits = readDioceseLimits(library);
  return limits === null ? { status: 'unavailable' } : locateDiocese(limits);
}

/**
 * Quand la messe s'ouvre, ou que l'app revient sur elle : cherche le diocèse où l'on est. C'est le seul moment où l'app lit la
 * position d'elle-même. La permission se demande une fois, la première, et l'app dit pourquoi ; après un refus, plus jamais d'ici. Un
 * diocèse choisi dans la liste, ou un nom saisi, arrête la recherche, même en cours.
 */
export function useFollowedDiocese(): void {
  const { settings, updateSettings } = useSettingControls();
  const library = useLibrary();
  const isFocused = useIsFocused();

  const isFollowing = useEffectEvent(() => settings.followsPosition && !isTyped(settings.bishopName));
  const keep = useEffectEvent((dioceseId: string | null) => {
    if (dioceseId !== settings.dioceseId) updateSettings({ dioceseId });
  });
  const follow = useEffectEvent(async () => {
    if (!isFollowing() || readDioceses(library).length === 0) return;
    // `abs` : l'heure du téléphone a pu reculer.
    if (Math.abs(Date.now() - lastSearch) < FRESH_MS) return;
    // Posé avant la réponse : la question du téléphone, en se fermant, ramène l'app et relancerait la recherche.
    lastSearch = Date.now();
    const answer = await searchDiocese(library);
    // Rien n'a été lu : le prochain retour à la messe cherchera encore, sans attendre.
    if (answer.status !== 'found' && answer.status !== 'outside') forgetDioceseSearch();
    if (!isFollowing()) return;
    if (answer.status === 'declined') {
      updateSettings({ followsPosition: false });
      say(POSITION_WORDS.declined, NOTICE_MS);
    }
    if (answer.status === 'found') keep(answer.dioceseId);
    // Hors des diocèses connus, l'évêque d'hier n'est plus celui du lieu. Sans réponse du téléphone, il reste.
    if (answer.status === 'outside') keep(null);
  });

  useEffect(() => {
    if (!isFocused) return undefined;
    void follow();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void follow();
    });
    return () => subscription.remove();
  }, [isFocused, library]);
}
