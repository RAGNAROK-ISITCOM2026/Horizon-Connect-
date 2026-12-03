import { Doto_700Bold } from '@expo-google-fonts/doto';
import { SpaceGrotesk_400Regular, SpaceGrotesk_500Medium } from '@expo-google-fonts/space-grotesk';
import { SpaceMono_400Regular, SpaceMono_700Bold } from '@expo-google-fonts/space-mono';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { View } from 'react-native';

import { FoundBox } from './src/ble/boxConnection';
import { BoxStatus } from './src/ble/protocol';
import { FindBoxScreen } from './src/screens/FindBoxScreen';
import { ResultScreen } from './src/screens/ResultScreen';
import { WifiScreen } from './src/screens/WifiScreen';
import { colors } from './src/theme/tokens';

// Keys are the family names used in src/theme/tokens.ts (fonts).
const FONT_FILES = {
  Doto_700Bold, SpaceGrotesk_400Regular, SpaceGrotesk_500Medium, SpaceMono_400Regular, SpaceMono_700Bold,
};

// Three screens in a fixed order, so plain state is enough; no navigation library.
type Step =
  | { screen: 'find' }
  | { screen: 'wifi'; box: FoundBox }
  | { screen: 'result'; box: FoundBox; status: BoxStatus; ssid: string };

export default function App() {
  const [step, setStep] = useState<Step>({ screen: 'find' });
  const [areFontsLoaded, fontError] = useFonts(FONT_FILES);

  // Fails open: if the fonts can't load, the screens show in the system font rather than not at all.
  // Until then, a plain night screen (no flash of the system font, no white frame).
  if (!areFontsLoaded && !fontError) {
    return <View style={{ flex: 1, backgroundColor: colors.night0 }} />;
  }

  return (
    <>
      <StatusBar style="light" />
      {step.screen === 'find' && <FindBoxScreen onSelect={(box) => setStep({ screen: 'wifi', box })} />}
      {step.screen === 'wifi' && (
        <WifiScreen
          box={step.box}
          onResult={(status, ssid) => setStep({ screen: 'result', box: step.box, status, ssid })}
          onBack={() => setStep({ screen: 'find' })}
        />
      )}
      {step.screen === 'result' && (
        <ResultScreen
          status={step.status}
          ssid={step.ssid}
          onRetry={() => setStep({ screen: 'wifi', box: step.box })}
          onDone={() => setStep({ screen: 'find' })}
        />
      )}
    </>
  );
}
