import { router, useLocalSearchParams } from 'expo-router';
import { useApp } from '../AppDataContext';
import { Screen } from '../components/Screen';
import { deletePhoto } from '../photos';
import { EntryScreen } from '../screens/EntryScreen';

export default function EntryRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const app = useApp();
  const entry = id ? app.entries.find((e) => e.id === id) : undefined;
  if (!app.profile) return null;
  return (
    <Screen>
      <EntryScreen
        key={entry?.id ?? 'new'}
        entry={entry}
        profile={app.profile}
        customProducts={app.customProducts}
        onAddCustomProduct={app.addCustomProduct}
        onSave={(e) => {
          app.saveEntry(e);
          // After logging a new day, offer to share it as a skincare or makeup post.
          if (!entry) router.replace({ pathname: '/share', params: { id: e.id } });
          else router.dismissTo('/journal');
        }}
        onDelete={(e) => {
          deletePhoto(e.photoUri);
          app.deleteEntry(e.id);
          router.dismissTo('/journal');
        }}
        onBack={() => router.back()}
      />
    </Screen>
  );
}
