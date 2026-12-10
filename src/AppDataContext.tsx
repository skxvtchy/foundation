import { createContext, ReactNode, use } from 'react';
import { useAppData } from './useAppData';

type AppData = ReturnType<typeof useAppData>;

const AppDataContext = createContext<AppData | null>(null);

/** Holds the single app-data store so every route shares it. */
export function AppDataProvider({ children }: { children: ReactNode }) {
  const app = useAppData();
  return <AppDataContext value={app}>{children}</AppDataContext>;
}

export function useApp(): AppData {
  const app = use(AppDataContext);
  if (!app) throw new Error('useApp must be used inside AppDataProvider');
  return app;
}
