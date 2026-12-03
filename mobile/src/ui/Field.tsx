// Text field in the website's style: hairline box, mono label above, cyan outline while focused (live).
import { useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { colors, fonts, radii } from '../theme/tokens';
import { MonoLabel } from './typography';

interface FieldProps extends Omit<TextInputProps, 'style' | 'placeholderTextColor'> {
  label: string;
}

export function Field({ label, ...input }: FieldProps) {
  const [isFocused, setIsFocused] = useState(false);
  return (
    <View style={styles.field}>
      <MonoLabel style={styles.label}>{label}</MonoLabel>
      <TextInput
        {...input}
        accessibilityLabel={label}
        placeholderTextColor={colors.ink3}
        onFocus={(event) => {
          setIsFocused(true);
          input.onFocus?.(event);
        }}
        onBlur={(event) => {
          setIsFocused(false);
          input.onBlur?.(event);
        }}
        style={[styles.input, isFocused && styles.focused]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: 14 },
  label: { marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: colors.ruleStrong, borderRadius: radii.card, backgroundColor: colors.night1,
    color: colors.ink, fontFamily: fonts.sans, fontSize: 16, paddingHorizontal: 14, paddingVertical: 12,
  },
  focused: { borderColor: colors.oledLine },
});
