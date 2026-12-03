// The website's three voices: dots (Doto) for titles, grotesque (Space Grotesk) for reading, mono (Space Mono)
// for small uppercase labels. Cyan text only for something live; never red text.
import type { ReactNode } from 'react';
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';

import { colors, fonts, type } from '../theme/tokens';

interface TextProps {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
}

/** Big dot-matrix title, like the website's headings. */
export function DotTitle({ children, style }: TextProps) {
  return <Text accessibilityRole="header" style={[styles.dots, style]}>{children}</Text>;
}

/** Small uppercase mono label (section names, hints on hardware). */
export function MonoLabel({ children, style }: TextProps) {
  return <Text style={[styles.label, style]}>{children}</Text>;
}

/** Reading text. */
export function Body({ children, style }: TextProps) {
  return <Text style={[styles.body, style]}>{children}</Text>;
}

/** A problem to fix. Ink, not red (red is for actions only), marked by a left rule and announced. */
export function Problem({ children }: { children: ReactNode }) {
  return <Text accessibilityRole="alert" style={styles.problem}>{children}</Text>;
}

const styles = StyleSheet.create({
  dots: { fontFamily: fonts.dots, color: colors.ink, ...type.display },
  label: { fontFamily: fonts.mono, color: colors.ink3, textTransform: 'uppercase', ...type.label },
  body: { fontFamily: fonts.sans, color: colors.ink2, ...type.body },
  problem: {
    fontFamily: fonts.sans, color: colors.ink, ...type.body,
    borderLeftWidth: 2, borderLeftColor: colors.ink, paddingLeft: 12, marginTop: 8, marginBottom: 12,
  },
});
