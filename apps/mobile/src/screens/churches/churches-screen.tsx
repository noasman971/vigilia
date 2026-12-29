import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Keyboard, StyleSheet } from 'react-native';
import { SpokenStatus } from '../../accessibility/spoken-status';
import type { ChurchDirectory } from '../../churches/church-directory';
import type { Place } from '../../churches/church-types';
import { hasMapGround } from '../../churches/map-tiles';
import { searchPlaces } from '../../churches/town-search';
import { changeDiary } from '../../companion/use-diary';
import { useLibrary } from '../../library/library-context';
import type { Library } from '../../library/library-types';
import { SPACE } from '../../theme/tokens';
import { PageHeader, PageText, ScrollPage } from '../../ui/page';
import { ChurchAnswers } from './church-answers';
import { ChurchesInList } from './churches-in-list';
import { ChurchesOnMap, type MapSearch } from './churches-on-map';
import { useConfessioRefresh } from './confessio-updates';
import { locateMe } from './locate-me';
import { NearestChurchCard } from './next-confession-card';
import { PlaceField } from './place-field';
import { useChurchDirectory, useChurchPlace } from './use-churches';
import { useOpeningPosition, type PositionSearch } from './use-opening-position';

/** « Où se confesser » : les églises d'autour sur une carte, ou dans une liste si la bibliothèque n'a pas ce fond. */
export function ChurchesScreen() {
  const library = useLibrary();
  const directory = useChurchDirectory();
  if (library !== null && directory !== null) {
    return <Churches library={library} directory={directory} />;
  }
  return (
    <ScrollPage bottom="alone" header={<PageHeader title="Où se confesser" />}>
      <PageText>Cette version de l’app n’a pas la liste des églises.</PageText>
    </ScrollPage>
  );
}

type ChurchesProps = { readonly library: Library; readonly directory: ChurchDirectory };

function Churches({ library, directory }: ChurchesProps) {
  const place = useChurchPlace();
  const position = useOpeningPosition(place);
  useConfessioRefresh(library);
  const [typed, setTyped] = useState('');
  const answers = useMemo(
    () => searchPlaces(library, directory, typed, place),
    [library, directory, typed, place],
  );
  const search = { typed, answers, onType: setTyped };
  const hasMap = useMemo(() => place !== null && hasMapGround(library, place), [library, place]);
  return place !== null && hasMap ? (
    <ChurchesOnMap {...{ library, directory, place, search }} />
  ) : (
    <ChurchesPage {...{ directory, place, position, search }} />
  );
}

type ChurchesPageProps = {
  readonly directory: ChurchDirectory;
  readonly place: Place | null;
  readonly position: PositionSearch;
  readonly search: MapSearch;
};

/** Page sans carte : le lieu à choisir, puis l'église la plus proche et la liste. */
function ChurchesPage({ directory, place, position, search }: ChurchesPageProps) {
  const router = useRouter();
  const { typed, answers, onType } = search;
  const choose = (chosen: Place) => {
    // Le champ garde la main : sans cela, le clavier couvrirait la réponse.
    Keyboard.dismiss();
    changeDiary((diary) => ({ ...diary, place: chosen }));
    onType('');
  };
  const locate = () => {
    onType('');
    void locateMe();
  };
  return (
    <ScrollPage bottom="alone" header={<PageHeader title="Où se confesser" />}>
      {place === null && <PlaceRequest search={position} />}
      <PlaceField
        placeName={place?.name ?? 'Votre ville ou code postal'}
        value={typed}
        onChange={onType}
        onLocate={locate}
      />
      {answers !== null ? (
        <ChurchAnswers
          {...answers}
          onPlace={choose}
          onChurch={({ id }) => router.navigate({ pathname: '/eglise/[id]', params: { id } })}
        />
      ) : (
        place !== null && (
          <>
            <NearestChurchCard directory={directory} place={place} />
            <ChurchesInList key={`${place.lat} ${place.lon}`} {...{ directory, place }} />
          </>
        )
      )}
    </ScrollPage>
  );
}

const REQUESTS: Readonly<Record<PositionSearch, string>> = {
  searching: 'Vigilia cherche l’église la plus proche. Votre position ne quitte pas ce téléphone.',
  refused: 'Écrivez votre ville : l’app vous montrera l’église la plus proche.',
  unavailable:
    'Votre position n’est pas disponible. Écrivez votre ville : l’app vous montrera l’église la plus proche.',
};

/** Aucun lieu encore : pourquoi l'app demande la position, ou ce qu'il faut écrire à la place. */
function PlaceRequest({ search }: { readonly search: PositionSearch }) {
  const sentence = REQUESTS[search];
  return (
    <SpokenStatus sentence={sentence} style={styles.request}>
      <PageText>{sentence}</PageText>
    </SpokenStatus>
  );
}

const styles = StyleSheet.create({
  request: { paddingBottom: SPACE[4] },
});
