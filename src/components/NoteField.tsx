import { Text, TextInput, TextInputProps, View } from 'react-native';
import { createStyles, radius, useTheme } from '../theme';

/** Longest note or caption. A day's note becomes the post's caption, and posts allow 500 characters. */
export const NOTE_MAX = 500;

/** The text box for a day's notes and a post's caption: same look and the same limit, with a character count. */
export function NoteField(props: Omit<TextInputProps, 'maxLength' | 'multiline' | 'style'>) {
  const { colors } = useTheme();
  const styles = useStyles();
  const length = props.value?.length ?? 0;
  return (
    <View>
      <TextInput {...props} multiline maxLength={NOTE_MAX} placeholderTextColor={colors.tertiary} style={styles.input} />
      <Text style={[styles.count, length >= NOTE_MAX && { color: colors.rose }]}>
        {length}/{NOTE_MAX}
      </Text>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  input: {
    minHeight: 110, borderRadius: radius + 4, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line,
    backgroundColor: colors.card, padding: 14, paddingBottom: 28, fontSize: 15, lineHeight: 20, color: colors.ink, textAlignVertical: 'top',
  },
  count: { position: 'absolute', right: 14, bottom: 9, fontSize: 12, color: colors.tertiary },
}));
