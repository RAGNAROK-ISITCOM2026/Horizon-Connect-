// A row of LED dots, the website's glyph strip. Two uses:
//   - `lit`: a level (e.g. Wi-Fi signal, 3 of 4 dots lit);
//   - `isRunning`: a light running along the strip while something is in progress (searching, joining).
// With reduced motion a running strip holds still, every dot half-lit.
import { StyleSheet, View } from 'react-native';

import { colors } from '../theme/tokens';
import { useReducedMotion, useTicker } from './useReducedMotion';

interface GlyphStripProps {
  dots: number;
  lit?: number;
  isRunning?: boolean;
  /** Dot diameter in dp. */
  size?: number;
  accessibilityLabel?: string;
}

const STEP_MS = 70;
const TAIL = 3;

export function GlyphStrip({ dots, lit = 0, isRunning = false, size = 6, accessibilityLabel }: GlyphStripProps) {
  const isReduced = useReducedMotion();
  const isMoving = isRunning && !isReduced;
  const now = useTicker(STEP_MS, isMoving, 0);
  const head = Math.floor(now / STEP_MS) % (dots + TAIL);

  return (
    <View
      style={styles.row}
      accessible={accessibilityLabel !== undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={isRunning ? 'progressbar' : undefined}
    >
      {Array.from({ length: dots }, (_, i) => (
        <View
          key={i}
          style={{
            width: size, height: size, borderRadius: size / 2, marginRight: size * 0.6,
            backgroundColor: dotColor(i, { lit, isRunning, isMoving, head }),
          }}
        />
      ))}
    </View>
  );
}

function dotColor(i: number, s: { lit: number; isRunning: boolean; isMoving: boolean; head: number }): string {
  if (!s.isRunning) return i < s.lit ? colors.oled : colors.dotOff;
  if (!s.isMoving) return colors.oledMid;
  const distance = s.head - i;
  if (distance === 0) return colors.oled;
  if (distance > 0 && distance < TAIL) return colors.oledMid;
  return colors.dotOff;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
});
