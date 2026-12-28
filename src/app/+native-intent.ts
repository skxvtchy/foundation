/** A photo or video shared from another app opens Glam, which reads it (see useSharedLook). Every other link is left alone. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    if (new URL(path).hostname === 'expo-sharing') return '/tryon';
  } catch {
    // Not a full URL: an ordinary in-app path.
  }
  return path;
}
