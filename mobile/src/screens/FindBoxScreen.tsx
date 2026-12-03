import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { FoundBox, isBluetoothOn, requestBluetoothPermissions, scanForBoxes } from '../ble/boxConnection';

const SCAN_MS = 15000;

interface Props {
  onSelect: (box: FoundBox) => void;
}

export function FindBoxScreen({ onSelect }: Props) {
  const [boxes, setBoxes] = useState<FoundBox[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const stopScan = useRef<(() => void) | null>(null);
  const scanTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function stop() {
    stopScan.current?.();
    stopScan.current = null;
    if (scanTimer.current) {
      clearTimeout(scanTimer.current);
    }
    setIsScanning(false);
  }

  async function search() {
    stop();
    setProblem(null);
    setBoxes([]);
    if (!(await requestBluetoothPermissions())) {
      setProblem('Bluetooth permission is needed to find the box.');
      return;
    }
    if (!(await isBluetoothOn())) {
      setProblem('Turn Bluetooth on, then search again.');
      return;
    }
    setIsScanning(true);
    stopScan.current = scanForBoxes(
      (box) => setBoxes((found) => [...found, box]),
      (message) => {
        setProblem(message);
        stop();
      },
    );
    scanTimer.current = setTimeout(stop, SCAN_MS);
  }

  useEffect(() => stop, []);

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Find your box</Text>
      <Text style={styles.body}>On the box, open SETTINGS → PAIRING. Then search here.</Text>

      <Pressable style={styles.button} onPress={search} disabled={isScanning}>
        {isScanning ? <ActivityIndicator color="#0b0f14" /> : <Text style={styles.buttonText}>Search</Text>}
      </Pressable>

      {problem && <Text style={styles.problem}>{problem}</Text>}
      {isScanning && boxes.length === 0 && <Text style={styles.hint}>Searching…</Text>}

      <FlatList
        data={boxes}
        keyExtractor={(box) => box.id}
        renderItem={({ item }) => (
          <Pressable
            style={styles.box}
            onPress={() => {
              stop();
              onSelect(item);
            }}
          >
            <Text style={styles.boxName}>{item.name}</Text>
            <Text style={styles.hint}>Tap to set up Wi-Fi</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0b0f14', padding: 24, paddingTop: 64 },
  title: { color: '#e6f6ff', fontSize: 28, fontWeight: '700', marginBottom: 8 },
  body: { color: '#b8c7d4', fontSize: 16, lineHeight: 22, marginBottom: 24 },
  hint: { color: '#7d8b97', fontSize: 14 },
  problem: { color: '#ff8a7a', fontSize: 15, marginBottom: 16 },
  button: {
    backgroundColor: '#3d8bff', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginBottom: 24,
  },
  buttonText: { color: '#0b0f14', fontSize: 17, fontWeight: '700' },
  box: { borderWidth: 1, borderColor: '#24303b', borderRadius: 12, padding: 16, marginBottom: 12 },
  boxName: { color: '#e6f6ff', fontSize: 18, fontWeight: '600', marginBottom: 4 },
});
