import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { Alert, Pressable, Text, View } from 'react-native';
import { useApp } from '../AppDataContext';
import { CustomProduct, findProduct } from '../data/products';
import { today } from '../dates';
import { tap } from '../haptics';
import { place as rankPlace } from '../ranking';
import { Place, statusOf, useShelf } from '../shelf';
import { createStyles, useTheme } from '../theme';
import { Rating } from '../useAppData';
import { PressableScale } from './Motion';

const STARS: Rating[] = [1, 2, 3, 4, 5];

/** Your rating of a product and whether you use it, with the ways to change them. */
export function useProductUse(product: CustomProduct) {
  const { entries, opened, ratings, ranking, customProducts, setOpened, rateProduct, setRanking, saveCustomProduct } = useApp();
  const { place, setPlace } = useShelf();
  const { id } = product;
  // Shop products are saved on your account first, so the rest of the app knows what they are.
  const remember = () => {
    if (!findProduct(id, customProducts)) saveCustomProduct(product);
  };
  return {
    stars: ratings[id] ?? 0,
    status: statusOf(id, { entries, opened, ratings, place }),
    rate: (stars: Rating) => {
      remember();
      // Rating something you'd removed puts it back.
      if (place[id] === 'removed') setPlace(id, null);
      setRanking(rankPlace(ranking, ratings, id, stars));
      rateProduct(id, stars);
    },
    move: (to: Place) => {
      if (to !== 'removed') remember();
      setPlace(id, to);
      // The opened date (for expiry) only runs while you're using it.
      if (to !== 'using') setOpened(id, null);
      else if (!opened[id]) setOpened(id, today());
    },
  };
}

/** On a product's page: five stars to tap, then "I use this" and "I’ve tried it". */
export function ProductUse({ product }: { product: CustomProduct }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { stars: mine, status, rate, move } = useProductUse(product);
  const { name } = product;
  const pick = (to: 'using' | 'tried') => {
    if (status !== to) return move(to);
    Alert.alert(`Remove ${name}?`, 'It comes off your products. Your rating and logs stay.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => move('removed') },
    ]);
  };

  const button = (to: 'using' | 'tried', label: string, icon: SymbolViewProps['name']) => {
    const on = status === to;
    return (
      <PressableScale
        style={[styles.btn, on && styles.btnOn]}
        onPress={() => pick(to)}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        accessibilityLabel={`${label}: ${name}`}
      >
        <SymbolView name={on ? { ios: 'checkmark', android: 'check', web: 'check' } : icon} size={14} weight="semibold" tintColor={on ? '#fff' : colors.ink} fallback={null} />
        <Text style={[styles.text, on && { color: '#fff' }]} numberOfLines={1}>{label}</Text>
      </PressableScale>
    );
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.stars}>
        {STARS.map((n) => (
          <Pressable key={n} onPress={() => (tap(), rate(n))} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Rate ${name} ${n} star${n === 1 ? '' : 's'}`} accessibilityState={{ selected: mine === n }}>
            <SymbolView
              name={mine >= n ? { ios: 'star.fill', android: 'star', web: 'star' } : { ios: 'star', android: 'star_outline', web: 'star_outline' }}
              size={30}
              tintColor={mine >= n ? colors.rose : colors.control}
              fallback={<Text>{mine >= n ? '★' : '☆'}</Text>}
            />
          </Pressable>
        ))}
      </View>
      <View style={styles.row}>
        {button('using', 'I use this', { ios: 'plus', android: 'add', web: 'add' })}
        {button('tried', 'I’ve tried it', { ios: 'clock.arrow.circlepath', android: 'history', web: 'history' })}
      </View>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  wrap: { marginTop: 20, gap: 16 },
  stars: { flexDirection: 'row', gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  btn: {
    flex: 1, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: 14,
    borderRadius: 999, borderWidth: 1, borderColor: colors.line,
  },
  btnOn: { backgroundColor: colors.rose, borderColor: colors.rose },
  text: { fontSize: 15, fontWeight: '500', color: colors.ink },
}));
