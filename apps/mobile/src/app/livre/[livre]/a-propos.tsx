import { useLocalSearchParams } from 'expo-router';
import { BookAboutScreen } from '../../../screens/books/book-about-screen';

export default function BookAboutRoute() {
  const { livre } = useLocalSearchParams<{ livre: string }>();
  return <BookAboutScreen id={livre} />;
}
