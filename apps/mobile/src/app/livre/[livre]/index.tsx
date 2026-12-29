import { useLocalSearchParams } from 'expo-router';
import { BookTableScreen } from '../../../screens/books/book-table-screen';

export default function BookTableRoute() {
  const { livre } = useLocalSearchParams<{ livre: string }>();
  return <BookTableScreen id={livre} />;
}
