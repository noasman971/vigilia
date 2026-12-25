import { useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { todayInPhoneTimeZone } from '../../liturgy/day-view';
import { useToday } from '../../liturgy/use-today';
import { isStillResumable } from '../../preferences/reading-position';
import { preferences } from '../../preferences/store';
import { findResumableHour, type HourAddress } from './hour-place';
import {
  followHour,
  isEmptyRequest,
  NO_REQUEST,
  openHour,
  type FollowedHour,
  type HourRequest,
  type PhoneMoment,
} from './hour-request';

type HourInView = {
  readonly shown: HourAddress;
  /** Va à une autre heure, ou à la même un autre jour. */
  readonly show: (address: HourAddress) => void;
};

function readPhoneMoment(): PhoneMoment {
  const now = new Date();
  return { today: todayInPhoneTimeZone(now), phoneHour: now.getHours() };
}

/** Ce que cet écran demande à son navigateur : ôter de l'adresse ce qui a servi. */
type HourNavigation = { setParams(params: { date: undefined; heure: undefined }): void };

/**
 * Une demande ne sert qu'une fois, puis sort de l'adresse : Aujourd'hui peut redemander la même heure après qu'on en a
 * choisi une autre dans la grille.
 */
function useServedRequest(request: HourRequest): void {
  const navigation = useNavigation<HourNavigation>();
  const { date, hour } = request;
  const serve = useEffectEvent(() => {
    if (!isEmptyRequest({ date, hour })) navigation.setParams({ date: undefined, heure: undefined });
  });
  useEffect(() => serve(), [date, hour]);
}

/**
 * Heure que l'écran montre, pour une demande. Elle ne change jamais sous les yeux de qui la dit : ni à minuit, ni au
 * retour après moins de trois heures. Après trois heures, l'onglet revient à l'heure du moment.
 */
export function useFollowedHour(request: HourRequest): HourInView {
  const today = useToday();
  const [followed, setFollowed] = useState<FollowedHour>(() =>
    openHour(request, readPhoneMoment(), findResumableHour(preferences, new Date())),
  );
  const next = followHour(followed, request, today);
  if (next !== followed) setFollowed(next);
  useServedRequest(request);
  useLongAbsence(() =>
    setFollowed(({ request: last }) => ({ ...openHour(NO_REQUEST, readPhoneMoment(), null), request: last })),
  );
  const { date, hour } = next;
  return { shown: { date, hour }, show: (address) => setFollowed({ ...address, request: next.request }) };
}

/** Prévient au retour sur l'écran, ou dans l'app, quand on l'a quitté depuis trois heures ou plus. */
function useLongAbsence(onLongAbsence: () => void): void {
  const navigation = useNavigation();
  const leftAt = useRef<number | null>(null);
  const notify = useRef(onLongAbsence);
  useEffect(() => {
    notify.current = onLongAbsence;
  });
  const comeBack = useCallback(() => {
    const left = leftAt.current;
    leftAt.current = null;
    if (left !== null && !isStillResumable(left, Date.now())) notify.current();
  }, []);
  const leave = useCallback(() => {
    leftAt.current ??= Date.now();
  }, []);
  useFocusEffect(
    useCallback(() => {
      comeBack();
      return leave;
    }, [comeBack, leave]),
  );
  useEffect(() => {
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active' && navigation.isFocused()) comeBack();
      if (state === 'background') leave();
    });
    return () => appState.remove();
  }, [comeBack, leave, navigation]);
}
