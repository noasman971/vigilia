import type { FoundName } from '../../churches/church-names';
import type { Place } from '../../churches/church-types';
import type { SearchAnswers } from '../../churches/town-search';
import { PageText, SectionTitle } from '../../ui/page';
import { Row, RowGroup } from '../../ui/rows';

type ChurchAnswersProps = SearchAnswers & {
  readonly onPlace: (place: Place) => void;
  readonly onChurch: (church: FoundName) => void;
};

/** Villes et églises qui répondent à ce qu'on tape. */
export function ChurchAnswers({ towns, churches, onPlace, onChurch }: ChurchAnswersProps) {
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
              onPress={() => onPlace(place)}
            />
          ))}
        </RowGroup>
      )}
      {churches.length > 0 && (
        <>
          <SectionTitle>Églises</SectionTitle>
          <RowGroup>
            {churches.map((church) => (
              <Row key={church.id} title={church.name} text={church.town} onPress={() => onChurch(church)} />
            ))}
          </RowGroup>
        </>
      )}
    </>
  );
}
