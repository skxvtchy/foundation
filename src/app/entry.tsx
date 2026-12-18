import { router, useLocalSearchParams } from 'expo-router';
import { useApp } from '../AppDataContext';
import { Screen } from '../components/Screen';
import { deletePhoto } from '../photos';
import { EntryScreen } from '../screens/EntryScreen';

export default function EntryRoute() {
  const { id, photo } = useLocalSearchParams<{ id?: string; photo?: string }>();
  const app = useApp();
  const entry = id ? app.entries.find((e) => e.id === id) : undefined;
  if (!app.profile) return null;
  return (
    <Screen>
      <EntryScreen
        key={entry?.id ?? 'new'}
        entry={entry}
        initialPhotoUri={entry ? undefined : photo}
        profile={app.profile}
        customProducts={app.customProducts}
        onAddCustomProduct={app.addCustomProduct}
        onSave={(e) => {
          app.saveEntry(e);
          // After logging a new day, go straight to posting it.
          if (!entry) router.replace({ pathname: '/share', params: { id: e.id } });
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
