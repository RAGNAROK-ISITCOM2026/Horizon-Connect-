import { useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { FoundBox, isBluetoothOn, requestBluetoothPermissions, scanForBoxes } from '../ble/boxConnection';
import { forgetRememberedBox, loadRememberedBox } from '../phone/pairingMemory';
import { colors, fonts, space, type } from '../theme/tokens';
import { Button, TextLink } from '../ui/Button';
import { GlyphStrip } from '../ui/GlyphStrip';
import { OledPanel } from '../ui/OledPanel';
import { Panel } from '../ui/Panel';
import { Screen } from '../ui/Screen';
import { Body, DotTitle, MonoLabel, Problem } from '../ui/typography';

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
  const [rememberedBox, setRememberedBox] = useState<FoundBox | null>(null);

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
      setProblem('L’autorisation Bluetooth est nécessaire pour trouver la boîte.');
      return;
    }
    if (!(await isBluetoothOn())) {
      setProblem('Activez le Bluetooth, puis relancez la recherche.');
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

  useEffect(() => {
    void loadRememberedBox().then(setRememberedBox);
    return stop;
  }, []);

  function open(box: FoundBox) {
    stop();
    onSelect(box);
  }

  async function forget() {
    if (await forgetRememberedBox()) {
      setRememberedBox(null);
    } else {
      setProblem('Impossible d’oublier la boîte.');
    }
  }

  const otherBoxes = boxes.filter((box) => box.id !== rememberedBox?.id);
  const screenLines = isScanning ? ['RECHERCHE', 'APPAIRAGE'] : ['PRETE', 'APPAIRAGE'];

  return (
    <Screen>
      <View style={styles.content}>
        <MonoLabel style={styles.kicker}>Horizon Connect · étape 1 / 3</MonoLabel>
        <DotTitle style={styles.title}>Trouvez votre boîte.</DotTitle>
        <Body style={styles.lede}>Sur la boîte, ouvrez SETTINGS → PAIRING. Puis lancez la recherche ici.</Body>

        <OledPanel
          mood={isScanning ? 'look' : 'awake'}
          lines={screenLines}
          isLit={isScanning}
          accessibilityLabel={isScanning ? 'Écran de la boîte : recherche en cours.' : 'Écran de la boîte : prête pour l’appairage.'}
        />

        {rememberedBox && (
          <Panel isLive>
            <MonoLabel style={styles.liveLabel}>Votre boîte</MonoLabel>
            <Text style={styles.boxName}>{rememberedBox.name}</Text>
            <Body>Touchez « Se connecter », pas besoin de chercher.</Body>
            <View style={styles.rememberedActions}>
              <Button variant="action" label="Se connecter" onPress={() => open(rememberedBox)} />
              <TextLink onPress={forget}>Oublier cette boîte</TextLink>
            </View>
          </Panel>
        )}

        <Button
          variant={rememberedBox ? 'ghost' : 'action'}
          label={isScanning ? 'Recherche…' : 'Rechercher'}
          onPress={search}
          isDisabled={isScanning}
        />

        {isScanning && (
          <View style={styles.scanning}>
            <GlyphStrip dots={18} isRunning accessibilityLabel="Recherche des boîtes en cours" />
            {boxes.length === 0 && <MonoLabel style={styles.scanningLabel}>Recherche…</MonoLabel>}
          </View>
        )}
        {problem && <Problem>{problem}</Problem>}

        {otherBoxes.length > 0 && <MonoLabel style={styles.listLabel}>Boîtes à proximité · {otherBoxes.length}</MonoLabel>}
        <FlatList
          data={otherBoxes}
          keyExtractor={(box) => box.id}
          renderItem={({ item }) => (
            <Panel onPress={() => open(item)} accessibilityLabel={`${item.name}, configurer le Wi-Fi`}>
              <Text style={styles.boxName}>{item.name}</Text>
              <MonoLabel>Toucher pour configurer le Wi-Fi →</MonoLabel>
            </Panel>
          )}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, padding: space.gutter, paddingTop: space.top },
  kicker: { marginBottom: 14 },
  title: { marginBottom: 12 },
  lede: { fontSize: type.lede.fontSize, lineHeight: type.lede.lineHeight, marginBottom: 24 },
  liveLabel: { color: colors.oled, marginBottom: 6 },
  boxName: { fontFamily: fonts.sansMedium, color: colors.ink, ...type.h3, marginBottom: 4 },
  rememberedActions: { marginTop: 14 },
  scanning: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  scanningLabel: { marginLeft: 12 },
  listLabel: { marginTop: 8, marginBottom: 10 },
});
