// Pill buttons, as on the website: "action" (signal red, white text) only for the one main action of a
// screen; "ghost" (outlined) for everything else. TextLink for small mono links (back, forget).
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { colors, fonts, radii } from '../theme/tokens';

export type ButtonVariant = 'action' | 'ghost';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  isBusy?: boolean;
  isDisabled?: boolean;
}

export function Button({ label, onPress, variant = 'ghost', isBusy = false, isDisabled = false }: ButtonProps) {
  const isAction = variant === 'action';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled || isBusy, busy: isBusy }}
      disabled={isDisabled || isBusy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        isAction ? styles.action : styles.ghost,
        pressed && (isAction ? styles.actionPressed : styles.ghostPressed),
        pressed && styles.pressed,
        (isDisabled || isBusy) && styles.disabled,
      ]}
    >
      {isBusy
        ? <ActivityIndicator color={isAction ? colors.white : colors.ink} />
        : <Text style={[styles.label, isAction ? styles.actionLabel : styles.ghostLabel]}>{label}</Text>}
    </Pressable>
  );
}

export function TextLink({ children, onPress }: { children: ReactNode; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={8}>
      {({ pressed }) => <Text style={[styles.link, pressed && styles.linkPressed]}>{children}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52, borderRadius: radii.pill, paddingHorizontal: 22,
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  action: { backgroundColor: colors.signal },
  actionPressed: { backgroundColor: colors.signalPress },
  ghost: { borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.2)' },
  ghostPressed: { borderColor: 'rgba(255, 255, 255, 0.5)', backgroundColor: 'rgba(255, 255, 255, 0.05)' },
  pressed: { transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.5 },
  label: { fontFamily: fonts.monoBold, fontSize: 13, letterSpacing: 1.3, textTransform: 'uppercase' },
  actionLabel: { color: colors.white },
  ghostLabel: { color: colors.ink },
  link: {
    fontFamily: fonts.mono, fontSize: 12, letterSpacing: 1.2, textTransform: 'uppercase',
    color: colors.ink2, textDecorationLine: 'underline', paddingVertical: 6,
  },
  linkPressed: { color: colors.ink },
});
