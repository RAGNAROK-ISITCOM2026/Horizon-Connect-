import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BoxStatus } from '../ble/protocol';

const RESULTS: Partial<Record<BoxStatus, { title: string; body: string }>> = {
  connected: { title: 'Box is online', body: 'It will reconnect to this network by itself after a restart.' },
  wrong_password: { title: 'Wrong password', body: 'The box could not join with that password.' },
  not_found: { title: 'Network not found', body: 'The box cannot see that network. Check the name and that it is in range.' },
  failed: { title: 'Could not connect', body: 'The box tried but could not join the network.' },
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
    <View style={styles.screen}>
      <Text style={[styles.title, isOnline ? styles.success : styles.failure]}>{result.title}</Text>
      <Text style={styles.network}>{ssid}</Text>
      <Text style={styles.body}>{result.body}</Text>

      {!isOnline && (
        <Pressable style={styles.button} onPress={onRetry}>
          <Text style={styles.buttonText}>Try again</Text>
        </Pressable>
      )}
      <Pressable style={isOnline ? styles.button : styles.secondary} onPress={onDone}>
        <Text style={isOnline ? styles.buttonText : styles.secondaryText}>Done</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0b0f14', padding: 24, paddingTop: 96 },
  title: { fontSize: 30, fontWeight: '700', marginBottom: 8 },
  success: { color: '#7ee2a8' },
  failure: { color: '#ff8a7a' },
  network: { color: '#e6f6ff', fontSize: 18, marginBottom: 16 },
  body: { color: '#b8c7d4', fontSize: 16, lineHeight: 22, marginBottom: 32 },
  button: {
    backgroundColor: '#3d8bff', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginBottom: 12,
  },
  buttonText: { color: '#0b0f14', fontSize: 17, fontWeight: '700' },
  secondary: { borderWidth: 1, borderColor: '#24303b', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  secondaryText: { color: '#e6f6ff', fontSize: 17, fontWeight: '600' },
});
