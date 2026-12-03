// Hairline card (the website's night-1 panels). Pass onPress to make the whole card a button.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radii } from '../theme/tokens';

interface PanelProps {
  children: ReactNode;
  onPress?: () => void;
  /** Cyan outline: this card is the live / chosen one (e.g. the selected network). */
  isLive?: boolean;
  accessibilityLabel?: string;
}

export function Panel({ children, onPress, isLive = false, accessibilityLabel }: PanelProps) {
  if (!onPress) return <View style={[styles.panel, isLive && styles.live]}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: isLive }}
      onPress={onPress}
      style={({ pressed }) => [styles.panel, isLive && styles.live, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: colors.night1, borderWidth: 1, borderColor: colors.rule, borderRadius: radii.card,
    padding: 16, marginBottom: 10,
  },
  live: { borderColor: colors.oledLine, backgroundColor: colors.oledSoft },
  pressed: { backgroundColor: colors.night2 },
});
