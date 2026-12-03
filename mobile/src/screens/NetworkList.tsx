import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { WifiNetwork } from '../ble/protocol';

interface Props {
  networks: WifiNetwork[];
  selectedSsid: string | null;
  isOtherSelected: boolean;
  onSelect: (ssid: string) => void;
  onSelectOther: () => void;
}

/** The networks the box can see, strongest first, plus "Other network…" for hidden ones. */
export function NetworkList({ networks, selectedSsid, isOtherSelected, onSelect, onSelectOther }: Props) {
  return (
    <View style={styles.list}>
      {networks.map((network) => (
        <Row key={network.ssid} isSelected={selectedSsid === network.ssid} onPress={() => onSelect(network.ssid)}>
          <Text style={styles.name} numberOfLines={1}>{network.ssid}</Text>
          <Text style={styles.meta}>{network.isOpen ? '' : '🔒 '}{signalBars(network.rssi)}</Text>
        </Row>
      ))}
      <Row isSelected={isOtherSelected} onPress={onSelectOther}>
        <Text style={styles.name}>Other network…</Text>
      </Row>
    </View>
  );
}

function Row({ isSelected, onPress, children }: { isSelected: boolean; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable style={[styles.row, isSelected && styles.rowSelected]} onPress={onPress}>
      {children}
    </Pressable>
  );
}

// 4 bars at -55 dBm or better, 1 bar below -75 dBm.
function signalBars(rssi: number): string {
  const bars = rssi >= -55 ? 4 : rssi >= -65 ? 3 : rssi >= -75 ? 2 : 1;
  return '▮'.repeat(bars) + '▯'.repeat(4 - bars);
}

const styles = StyleSheet.create({
  list: { marginBottom: 16 },
  row: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderWidth: 1, borderColor: '#24303b', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 8,
  },
  rowSelected: { borderColor: '#3d8bff', backgroundColor: '#13202e' },
  name: { color: '#e6f6ff', fontSize: 16, flexShrink: 1, marginRight: 12 },
  meta: { color: '#7d8b97', fontSize: 14 },
});
