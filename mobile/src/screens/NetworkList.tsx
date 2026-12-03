import { StyleSheet, Text, View } from 'react-native';

import { WifiNetwork } from '../ble/protocol';
import { colors, fonts } from '../theme/tokens';
import { GlyphStrip } from '../ui/GlyphStrip';
import { Panel } from '../ui/Panel';
import { MonoLabel } from '../ui/typography';

interface Props {
  networks: WifiNetwork[];
  selectedSsid: string | null;
  isOtherSelected: boolean;
  onSelect: (ssid: string) => void;
  onSelectOther: () => void;
}

/** The networks the box can see, strongest first, plus "Autre réseau…" for hidden ones. */
export function NetworkList({ networks, selectedSsid, isOtherSelected, onSelect, onSelectOther }: Props) {
  return (
    <View style={styles.list}>
      {networks.map((network) => {
        const bars = signalBars(network.rssi);
        const security = network.isOpen ? 'ouvert' : 'protégé';
        return (
          <Panel
            key={network.ssid}
            isLive={selectedSsid === network.ssid}
            onPress={() => onSelect(network.ssid)}
            accessibilityLabel={`${network.ssid}, ${security}, signal ${bars} sur 4`}
          >
            <View style={styles.row}>
              <Text style={styles.name} numberOfLines={1}>{network.ssid}</Text>
              <View style={styles.meta}>
                <MonoLabel style={styles.security}>{network.isOpen ? 'Ouvert' : 'WPA'}</MonoLabel>
                <GlyphStrip dots={4} lit={bars} size={6} />
              </View>
            </View>
          </Panel>
        );
      })}
      <Panel isLive={isOtherSelected} onPress={onSelectOther} accessibilityLabel="Autre réseau, nom à saisir">
        <Text style={styles.name}>Autre réseau…</Text>
      </Panel>
    </View>
  );
}

// 4 bars at -55 dBm or better, 1 bar below -75 dBm.
function signalBars(rssi: number): number {
  return rssi >= -55 ? 4 : rssi >= -65 ? 3 : rssi >= -75 ? 2 : 1;
}

const styles = StyleSheet.create({
  list: { marginBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  name: { fontFamily: fonts.sansMedium, color: colors.ink, fontSize: 16, flexShrink: 1, marginRight: 12 },
  meta: { flexDirection: 'row', alignItems: 'center' },
  security: { marginRight: 10 },
});
