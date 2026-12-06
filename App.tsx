import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Tab, TabBar, isTab } from './src/components/TabBar';
import { deletePhoto } from './src/photos';
import { EntryScreen } from './src/screens/EntryScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { JournalScreen } from './src/screens/JournalScreen';
import { MyProductsScreen } from './src/screens/MyProductsScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { ProductsScreen } from './src/screens/ProductsScreen';
import { TryOnScreen } from './src/screens/TryOnScreen';
import { UndertoneScreen } from './src/screens/UndertoneScreen';
import { colors } from './src/theme';
import { JournalEntry, useAppData } from './src/useAppData';

type Route =
  | { name: 'home' }
  | { name: 'onboarding' }
  | { name: 'tryon' }
  | { name: 'products' }
  | { name: 'myproducts' }
  | { name: 'undertone' }
  | { name: 'journal' }
  | { name: 'entry'; entry?: JournalEntry; back: 'home' | 'journal' };

export default function App() {
  const [route, setRoute] = useState<Route>({ name: 'home' });
  const app = useAppData();
  const { profile } = app;
  const go = (r: Route) => setRoute(r);
  const goHome = () => go({ name: 'home' });

  const screen = () => {
    if (!app.loaded) return null;
    if (!profile || !profile.email || route.name === 'onboarding') {
      return (
        <OnboardingScreen
          initial={profile}
          onCancel={profile?.email ? goHome : undefined}
          onDone={(p) => {
            app.setProfile(p);
            go({ name: 'products' });
          }}
        />
      );
    }
    switch (route.name) {
      case 'home':
        return (
          <HomeScreen
            profile={profile}
            entries={app.entries}
            ratings={app.ratings}
            onOpen={(name) => go({ name })}
            onNewEntry={() => go({ name: 'entry', back: 'home' })}
          />
        );
      case 'tryon':
        return <TryOnScreen profile={profile} onSaveToJournal={app.saveEntry} />;
      case 'products':
        return <ProductsScreen profile={profile} onEdit={() => go({ name: 'onboarding' })} />;
      case 'myproducts':
        return (
          <MyProductsScreen
            profile={profile}
            entries={app.entries}
            ratings={app.ratings}
            customProducts={app.customProducts}
            onRate={app.rateProduct}
          />
        );
      case 'undertone':
        return (
          <UndertoneScreen
            currentUndertone={profile.undertone}
            onSave={(undertone) => app.setProfile({ ...profile, undertone })}
            onBack={goHome}
          />
        );
      case 'journal':
        return (
          <JournalScreen
            entries={app.entries}
            customProducts={app.customProducts}
            onNew={() => go({ name: 'entry', back: 'journal' })}
            onOpen={(entry) => go({ name: 'entry', entry, back: 'journal' })}
          />
        );
      case 'entry': {
        const back = () => go({ name: route.back });
        return (
          <EntryScreen
            key={route.entry?.id ?? 'new'}
            entry={route.entry}
            profile={profile}
            customProducts={app.customProducts}
            onAddCustomProduct={app.addCustomProduct}
            onSave={(e) => {
              app.saveEntry(e);
              go({ name: 'journal' });
            }}
            onDelete={(e) => {
              deletePhoto(e.photoUri);
              app.deleteEntry(e.id);
              go({ name: 'journal' });
            }}
            onBack={back}
          />
        );
      }
    }
  };

  const showTabs = app.loaded && !!profile?.email && isTab(route.name);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root}>
        <View style={{ flex: 1 }}>{screen()}</View>
        {showTabs && <TabBar active={route.name as Tab} onSelect={(name) => go({ name })} />}
        <StatusBar style="dark" />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
});
