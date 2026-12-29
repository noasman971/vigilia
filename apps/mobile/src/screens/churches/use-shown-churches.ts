import { useMemo } from 'react';
import type { ChurchDirectory } from '../../churches/church-directory';
import { wantsTraditional, type ChurchFilter } from '../../churches/church-filter';
import { readLocalTime } from '../../churches/church-times';
import type { Church, Place } from '../../churches/church-types';
import type { Camera, MapSize } from '../../churches/map-camera';
import type { MarkKinds } from '../../churches/map-marks';
import {
  countInView,
  findTimeZone,
  isFarView,
  listDrawnChurches,
  selectInView,
  selectWithin,
  sortChurches,
  type MapView,
  type SortedChurches,
  type Visit,
} from './map-visits';
import { useMinute } from './use-churches';

const NO_CHURCHES: readonly Church[] = [];

/** Églises autour d'une vue, et leur prochaine heure. */
function useSortedChurches(
  directory: ChurchDirectory,
  place: Place,
  filter: ChurchFilter,
  churches: readonly Church[],
  now: Date,
): SortedChurches {
  return useMemo(
    () => sortChurches(directory, churches, filter, place, now),
    [directory, churches, filter, place, now],
  );
}

/** Jour et fuseau du lieu qu'on regarde. */
function useLocalDay(churches: readonly Church[], camera: Camera, now: Date) {
  const timeZone = useMemo(() => findTimeZone(churches, camera), [churches, camera]);
  return { timeZone, today: readLocalTime(timeZone, now).date };
}

type Asked = {
  readonly directory: ChurchDirectory;
  readonly place: Place;
  readonly filter: ChurchFilter;
};

/** Ce que dit la liste. */
export type ListedChurches = {
  /** Églises qui ont une heure, de la plus proche à la plus loin. */
  readonly visits: readonly Visit[];
  /** Les autres, de même. */
  readonly silent: readonly Church[];
  readonly count: number;
};

const listed = (
  visits: readonly Visit[],
  silent: readonly { readonly church: Church }[],
): ListedChurches => ({
  ...{ visits, silent: silent.map(({ church }) => church) },
  count: visits.length + silent.length,
});
const wrap = (churches: readonly Church[]) => churches.map((church) => ({ church }));

type MapLook = Asked & {
  /** Vue du dernier arrêt. */
  readonly view: MapView;
  /** Vue sous le doigt : ses églises se dessinent avant l'arrêt. */
  readonly camera: Camera;
};

/** Églises de la carte : celles qu'elle dessine sous le doigt, et celles que dit la liste une fois arrêtée. */
export function useChurchesOnMap({ directory, place, filter, view, camera }: MapLook) {
  const { size } = view;
  const now = useMinute();
  const isRare = wantsTraditional(filter);
  const useChurchesOf = (seen: Camera) => {
    const isFar = useMemo(() => !isRare && isFarView(directory, seen, size), [seen]);
    const churches = useMemo(() => {
      if (isRare) return directory.listTraditional();
      return isFar ? NO_CHURCHES : listDrawnChurches(directory, seen, size);
    }, [seen, isFar]);
    return { isFar, churches };
  };
  const drawn = useChurchesOf(camera);
  const listedChurches = useChurchesOf(view.camera);
  const near = useSortedChurches(directory, place, filter, drawn.churches, now);
  const around = useSortedChurches(directory, place, filter, listedChurches.churches, now);
  const churches = useMemo(() => [...near.visits.map(toShown), ...near.silent], [near]);
  const kinds = useMemo((): MarkKinds => {
    const isNow = near.visits.filter((visit) => visit.isNow).map(({ shownId }) => shownId);
    return { silent: new Set(near.silent.map(({ id }) => id)), now: new Set(isNow) };
  }, [near]);
  const points = filter.isTimed ? directory.timedPoints : directory.points;
  const list = useMemo(() => {
    if (!listedChurches.isFar)
      return listed(selectInView(around.visits, view, place), selectInView(wrap(around.silent), view, place));
    return { visits: [], silent: NO_CHURCHES, count: countInView(points, view) };
  }, [listedChurches.isFar, around, view, place, points]);
  return {
    ...{ now, churches, kinds, list, isFar: listedChurches.isFar },
    farPoints: drawn.isFar ? points : null,
    ...useLocalDay(listedChurches.churches, view.camera, now),
  };
}

/** L'église telle que la carte la connaît ; la fiche qui donne l'heure peut en être une autre. */
const toShown = ({ church, shownId }: Visit): Church =>
  church.id === shownId ? church : { ...church, id: shownId };

type PageLook = Asked & { readonly camera: Camera; readonly size: MapSize };

/** Églises de la page sans carte : celles à moins de la distance dite. */
export function useChurchesWithin({ directory, place, filter, camera, size }: PageLook) {
  const now = useMinute();
  const isRare = wantsTraditional(filter);
  const { reach } = camera;
  const isFar = useMemo(
    () => !isRare && isFarView(directory, camera, size),
    [directory, camera, size, isRare],
  );
  const churches = useMemo(() => {
    if (isRare) return directory.listTraditional();
    return isFar ? NO_CHURCHES : directory.loadAround(place, reach);
  }, [directory, place, reach, isFar, isRare]);
  const { visits, silent } = useSortedChurches(directory, place, filter, churches, now);
  const list = useMemo(
    () => listed(selectWithin(visits, place, reach), selectWithin(wrap(silent), place, reach)),
    [visits, silent, place, reach],
  );
  return { now, list, isFar, ...useLocalDay(churches, camera, now) };
}
