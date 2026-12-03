import { StyleSheet, Text, View } from 'react-native';

import { BoxStatus } from '../ble/protocol';
import { colors, fonts, space, type } from '../theme/tokens';
import { Button } from '../ui/Button';
import { OledPanel } from '../ui/OledPanel';
import { Screen } from '../ui/Screen';
import { Body, DotTitle, MonoLabel } from '../ui/typography';

// The box's own words (screen, ASCII uppercase) next to plain French for the person holding the phone.
const RESULTS: Partial<Record<BoxStatus, { title: string; body: string; screen: string }>> = {
  connected: { title: 'Boîte en ligne.', body: 'Elle se reconnectera seule à ce réseau après un redémarrage.', screen: 'WIFI OK' },
  wrong_password: { title: 'Mot de passe incorrect.', body: 'La boîte n’a pas pu se connecter avec ce mot de passe.', screen: 'MAUVAIS MDP' },
  not_found: { title: 'Réseau introuvable.', body: 'La boîte ne voit pas ce réseau. Vérifiez son nom et qu’il est à portée.', screen: 'RESEAU ABSENT' },
  failed: { title: 'Connexion impossible.', body: 'La boîte a essayé mais n’a pas pu rejoindre le réseau.', screen: 'ECHEC WIFI' },
};

interface Props {
  status: BoxStatus;
  ssid: string;
  onRetry: () => void;
  onDone: () => void;
}

export function ResultScreen({ status, ssid, onRetry, onDone }: Props) {
  const isOnline = status === 'connected';
  const result = RESULTS[status] ?? RESULTS.failed!;

  return (
    <Screen>
      <View style={styles.content}>
        <MonoLabel style={styles.kicker}>Horizon Connect · étape 3 / 3</MonoLabel>
        {/* The mascot is never sad (MASCOT.md): a failure shows it attentive, not unhappy. */}
        <OledPanel
          mood={isOnline ? 'happy' : 'look'}
          lines={[result.screen]}
          isLit={isOnline}
          accessibilityLabel={`Écran de la boîte : ${result.title}`}
        />
        <DotTitle style={styles.title}>{result.title}</DotTitle>
        <View style={styles.network}>
          <MonoLabel>Réseau</MonoLabel>
          <Text style={[styles.ssid, isOnline && styles.ssidLive]} numberOfLines={1}>{ssid}</Text>
        </View>
        <Body style={styles.body}>{result.body}</Body>

        {!isOnline && <Button variant="action" label="Réessayer" onPress={onRetry} />}
        <Button variant={isOnline ? 'action' : 'ghost'} label="Terminé" onPress={onDone} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, padding: space.gutter, paddingTop: space.top },
  kicker: { marginBottom: 14 },
  title: { marginBottom: 16 },
  network: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.rule, paddingVertical: 12, marginBottom: 16,
  },
  ssid: { fontFamily: fonts.mono, color: colors.ink, fontSize: 15, flexShrink: 1, marginLeft: 16 },
  // Cyan: the box is now live on this network.
  ssidLive: { color: colors.oled },
  body: { fontSize: type.lede.fontSize, lineHeight: type.lede.lineHeight, marginBottom: 32 },
});
