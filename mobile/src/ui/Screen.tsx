// Every screen sits on the website's night background with its LED dot grid (the "off" LEDs).
// The grid is one tiny tile repeated by an Image behind the content, so it costs nothing per frame.
// Not ImageBackground: React Native 0.88 deprecates it in favour of a View with an absolutely positioned Image.
import type { ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { colors } from '../theme/tokens';

const DOT_GRID = require('../../assets/dot-grid.png');

export function Screen({ children }: { children: ReactNode }) {
  return (
    <View style={styles.screen}>
      <Image source={DOT_GRID} resizeMode="repeat" style={styles.grid} accessibilityIgnoresInvertColors />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.night0 },
  grid: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0.9 },
});
