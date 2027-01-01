import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, StyleSheet, type ScrollViewInstance } from 'react-native';
import { SpokenStatus } from '../../accessibility/spoken-status';
import type { ChurchDirectory } from '../../churches/church-directory';
import type { Place } from '../../churches/church-types';
import { prepareSearch, searchPlaces } from '../../churches/town-search';
import { changeDiary } from '../../companion/use-diary';
import { prepareWhenFree } from '../../device/free-time';
import { useLibrary } from '../../library/library-context';
import type { Library } from '../../library/library-types';
import { SPACE } from '../../theme/tokens';
import { PageHeader, PageText, ScrollPage, SectionTitle } from '../../ui/page';
import { Row, RowGroup } from '../../ui/rows';
import { useConfessioRefresh } from './confessio-updates';
import { locateMe } from './locate-me';
import { MapAndList } from './map-and-list';
import { NearestChurchCard } from './next-confession-card';
import { PlaceField } from './place-field';
import { useChurchDirectory, useChurchPlace } from './use-churches';
import { useOpeningPosition, type PositionSearch } from './use-opening-position';

/** « Où se confesser » : l'église la plus proche, puis celles d'autour, sur une carte si la bibliothèque en a une. */
export function ChurchesScreen() {
  const library = useLibrary();
  const directory = useChurchDirectory();
  const scrollRef = useRef<ScrollViewInstance>(null);
  return (
    <ScrollPage bottom="alone" scrollRef={scrollRef} header={<PageHeader title="Où se confesser" />}>
      {library === null || directory === null ? (
        <PageText>Cette version de l’app n’a pas la liste des églises.</PageText>
      ) : (
        <Churches library={library} directory={directory} />
      )}
    </ScrollPage>
  );
}

type ChurchesProps = { readonly library: Library; readonly directory: ChurchDirectory };

function Churches({ library, directory }: ChurchesProps) {
  const place = useChurchPlace();
  const search = useOpeningPosition(place);
  useConfessioRefresh(library);
  const [typed, setTyped] = useState('');
  // Plus de cent mille noms : lus d'un coup à la première lettre, ils figeraient l'écran.
  useEffect(() => prepareWhenFree(prepareSearch(library, directory)), [library, directory]);
  const answers = useMemo(
    () => searchPlaces(library, directory, typed, place),
    [library, directory, typed, place],
  );
  const choose = (chosen: Place) => {
    // Le champ garde la main : sans cela, le clavier couvrirait la réponse.
    Keyboard.dismiss();
    changeDiary((diary) => ({ ...diary, place: chosen }));
    setTyped('');
  };
  const locate = () => {
    setTyped('');
    void locateMe();
  };
  return (
    <>
      {place === null && <PlaceRequest search={search} />}
      <PlaceField
        placeName={place?.name ?? 'Votre ville ou code postal'}
        value={typed}
        onChange={setTyped}
        onLocate={locate}
      />
      {answers !== null ? (
        <Answers {...answers} onChoose={choose} />
      ) : (
        place !== null && (
          <>
            <NearestChurchCard directory={directory} place={place} />
            <MapAndList key={`${place.lat} ${place.lon}`} {...{ library, directory, place }} />
          </>
        )
      )}
    </>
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

type AnswersProps = NonNullable<ReturnType<typeof searchPlaces>> & {
  readonly onChoose: (place: Place) => void;
};

function Answers({ towns, churches, onChoose }: AnswersProps) {
  const router = useRouter();
  if (towns.length + churches.length === 0) {
    return (
      <PageText isSoft>
        Rien trouvé. Essayez un code postal, ou le nom d’une plus grande ville près de chez vous.
      </PageText>
    );
  }
  return (
    <>
      {towns.length > 0 && (
        <RowGroup>
          {towns.map(({ place, title, detail }) => (
            <Row
              key={`${title} ${place.lat} ${place.lon}`}
              title={title}
              text={detail}
              onPress={() => onChoose(place)}
            />
          ))}
        </RowGroup>
      )}
      {churches.length > 0 && (
        <>
          <SectionTitle>Églises</SectionTitle>
          <RowGroup>
            {churches.map(({ id, name, town }) => (
              <Row
                key={id}
                title={name}
                text={town}
                onPress={() => router.navigate({ pathname: '/eglise/[id]', params: { id } })}
              />
            ))}
          </RowGroup>
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  request: { paddingBottom: SPACE[4] },
});
