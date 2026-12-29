import { useLocalSearchParams } from 'expo-router';
import { BookChapterScreen } from '../../../screens/books/book-chapter-screen';

export default function BookChapterRoute() {
  const { livre, chapitre } = useLocalSearchParams<{ livre: string; chapitre: string }>();
  return <BookChapterScreen id={livre} chapter={chapitre} />;
}
