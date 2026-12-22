import { router, useLocalSearchParams } from 'expo-router';
import { useApp } from '../AppDataContext';
import { Screen } from '../components/Screen';
import { addDays, today } from '../dates';
import { deletePhoto } from '../photos';
import { EntryScreen } from '../screens/EntryScreen';

export default function EntryRoute() {
  const { id, photo, date } = useLocalSearchParams<{ id?: string; photo?: string; date?: string }>();
  const app = useApp();
  const entry = id ? app.entries.find((e) => e.id === id) : undefined;
  // What you're using now: products you've marked as opened, or logged in the last two weeks.
  const since = addDays(today(), -13);
  const usingIds = [
    ...new Set([...Object.keys(app.opened), ...app.entries.filter((e) => e.date >= since).flatMap((e) => e.productIds)]),
  ];
  if (!app.profile) return null;
  return (
    <Screen>
      <EntryScreen
        key={entry?.id ?? 'new'}
        entry={entry}
        initialPhotoUri={entry ? undefined : photo}
        initialDate={entry ? undefined : date}
        usingIds={usingIds}
        profile={app.profile}
        customProducts={app.customProducts}
        onAddCustomProduct={app.addCustomProduct}
        onSaveProduct={app.saveCustomProduct}
        onSave={(e) => {
          // A second log of the same kind today merges into the first, so share the id it was saved under.
          const savedId = app.saveEntry(e);
          // After logging a new day, go straight to posting it.
          if (!entry) router.replace({ pathname: '/share', params: { id: savedId } });
          else router.back();
        }}
        onDelete={(e) => {
          deletePhoto(e.photoUri);
          app.deleteEntry(e.id);
          router.back();
        }}
        onBack={() => router.back()}
      />
    </Screen>
  );
}
