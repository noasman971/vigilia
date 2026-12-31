import { useLocalSearchParams } from 'expo-router';
import { BookNoteScreen } from '../../../screens/books/book-note-screen';

export default function BookNoteRoute() {
  const { livre } = useLocalSearchParams<{ livre: string }>();
  return <BookNoteScreen id={livre} />;
}
