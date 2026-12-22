import { requireOptionalNativeModule } from 'expo';
import { ComponentProps } from 'react';
import { Image as RNImage } from 'react-native';

// expo-image keeps decoded photos in memory and on disk and draws them at the size they're shown,
// so scrolling past many photos stays smooth. Builds made before it was added fall back to RN's Image.
type ExpoImageModule = typeof import('expo-image');
const ExpoImage: ExpoImageModule | null = requireOptionalNativeModule('ExpoImage')
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require('expo-image') as ExpoImageModule)
  : null;

type Props = ComponentProps<typeof RNImage>;

const FIT = { cover: 'cover', contain: 'contain', stretch: 'fill', center: 'none', repeat: 'cover', none: 'none' } as const;

/** Drop-in for React Native's Image, cached where the build supports it. */
export function Image({ resizeMode = 'cover', source, style, ...rest }: Props) {
  if (!ExpoImage) return <RNImage source={source} style={style} resizeMode={resizeMode} {...rest} />;
  return (
    <ExpoImage.Image
      source={source as never}
      style={style as never}
      contentFit={FIT[resizeMode]}
      cachePolicy="memory-disk"
      recyclingKey={typeof source === 'object' && source && 'uri' in source ? String(source.uri) : undefined}
      transition={120}
      onError={rest.onError as never}
      accessibilityLabel={rest.accessibilityLabel}
      accessible={rest.accessible}
    />
  );
}
