import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';

import { FoundBox } from './src/ble/boxConnection';
import { BoxStatus } from './src/ble/protocol';
import { FindBoxScreen } from './src/screens/FindBoxScreen';
import { ResultScreen } from './src/screens/ResultScreen';
import { WifiScreen } from './src/screens/WifiScreen';

// Three screens in a fixed order, so plain state is enough; no navigation library.
type Step =
  | { screen: 'find' }
  | { screen: 'wifi'; box: FoundBox }
  | { screen: 'result'; box: FoundBox; status: BoxStatus; ssid: string };

export default function App() {
  const [step, setStep] = useState<Step>({ screen: 'find' });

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
