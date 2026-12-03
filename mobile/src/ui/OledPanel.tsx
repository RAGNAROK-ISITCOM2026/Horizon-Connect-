// The box's 128×32 OLED screen, drawn on the phone: the pixel mascot on the left, up to two lines of
// screen text on the right, the power square top right. Cyan on black, like the website's OledScreen.
import { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { colors, fonts, radii } from '../theme/tokens';
import { litRuns, MASCOT_SIZE, mascotPixels, type Mood } from './mascotPixels';
import { useReducedMotion, useTicker } from './useReducedMotion';

interface OledPanelProps {
  mood: Mood;
  /** Screen text, ASCII uppercase like the real screen (e.g. ['WIFI OK', 'BONNE NUIT']). */
  lines: readonly string[];
  /** Something is on: the antenna blinks and the power square is filled. */
  isLit?: boolean;
  /** Plain-French reading of the screen for screen readers (the screen text has no accents). */
  accessibilityLabel: string;
}

/** The mascot's fastest rhythm is the 250 ms eye dart; 125 ms keeps every change on time. */
const TICK_MS = 125;

export function OledPanel({ mood, lines, isLit = false, accessibilityLabel }: OledPanelProps) {
  const [height, setHeight] = useState(0);
  const isReduced = useReducedMotion();
  const now = useTicker(TICK_MS, !isReduced);
  const onLayout = (event: LayoutChangeEvent) => setHeight(event.nativeEvent.layout.height);
  const pixel = height / MASCOT_SIZE;

  return (
    <View style={styles.bezel} accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <View style={styles.screen} onLayout={onLayout}>
        <View style={{ width: height, height }}>
          {pixel > 0 && litRuns(mascotPixels(mood, now, isLit)).map(([x, y, length]) => (
            <View
              key={`${x}-${y}`}
              style={[styles.pixel, { left: x * pixel, top: y * pixel, width: length * pixel, height: pixel }]}
            />
          ))}
        </View>
        <View style={styles.text}>
          {/* Text size follows the measured height; before the first layout it is 0, and Android throws on
              fontSize 0 ("FontSize should be a positive value"), so nothing is drawn until then. */}
          {height > 0 && lines.map((line) => (
            <Text key={line} style={[styles.line, { fontSize: height * 0.26, lineHeight: height * 0.32 }]} numberOfLines={1}>
              {line}
            </Text>
          ))}
        </View>
        <View style={[styles.power, isLit && styles.powerLit]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bezel: {
    backgroundColor: colors.night1, borderWidth: 1, borderColor: colors.rule, borderRadius: radii.card,
    padding: 10, marginBottom: 24,
  },
  screen: {
    aspectRatio: 4, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.oledBlack,
    borderRadius: radii.oled, borderWidth: 1, borderColor: 'rgba(143, 216, 255, 0.18)', overflow: 'hidden',
    shadowColor: colors.oled, shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 0 },
  },
  pixel: { position: 'absolute', backgroundColor: colors.oled },
  text: { flex: 1, paddingLeft: 8, paddingRight: 18, justifyContent: 'center' },
  line: { fontFamily: fonts.dots, color: colors.oled },
  power: {
    position: 'absolute', top: 6, right: 6, width: 7, height: 7, borderWidth: 1, borderColor: colors.oled,
  },
  powerLit: { backgroundColor: colors.oled },
});
