import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { BoxSession, FoundBox, describeError } from '../ble/boxConnection';
import { BoxStatus, FINAL_STATUSES, findCredentialsProblem } from '../ble/protocol';

// What the box is doing, in words. Final results are shown by ResultScreen instead.
const STATUS_TEXT: Partial<Record<BoxStatus, string>> = {
  waiting: 'Connected to the box.',
  paired: 'Paired with the box.',
  connecting: 'The box is joining the network…',
  rejected: 'The box refused: pair with the code first, then send again.',
  bad_request: 'The box refused these details. Check the name and password.',
};

interface Props {
  box: FoundBox;
  onResult: (status: BoxStatus, ssid: string) => void;
  onBack: () => void;
}

export function WifiScreen({ box, onResult, onBack }: Props) {
  const [session, setSession] = useState<BoxSession | null>(null);
  const [status, setStatus] = useState<BoxStatus | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [ssid, setSsid] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    let isMounted = true;
    let opened: BoxSession | null = null;
    BoxSession.open(
      box,
      (next) => isMounted && setStatus(next),
      () => isMounted && setProblem('The box disconnected. Is its PAIRING screen still open?'),
    )
      .then((newSession) => {
        if (!isMounted) {
          void newSession.close();
          return;
        }
        opened = newSession;
        setSession(newSession);
      })
      .catch((error: unknown) => isMounted && setProblem(describeError(error)));
    return () => {
      isMounted = false;
      void opened?.close();
    };
  }, [box]);

  // Only a new status from the box finishes the screen, not typing in the fields.
  useEffect(() => {
    if (status && FINAL_STATUSES.includes(status)) {
      onResult(status, ssid);
    }
  }, [status]);

  async function send() {
    const credentials = { ssid, password };
    const issue = findCredentialsProblem(credentials);
    if (issue) {
      setProblem(issue);
      return;
    }
    if (!session) {
      return;
    }
    setProblem(null);
    setIsSending(true);
    try {
      await session.sendWifi(credentials);
    } catch (error: unknown) {
      setProblem(describeError(error));
    } finally {
      setIsSending(false);
    }
  }

  const isBusy = !session || isSending || status === 'connecting';

  return (
    <View style={styles.screen}>
      <Pressable onPress={onBack}>
        <Text style={styles.link}>‹ Back</Text>
      </Pressable>
      <Text style={styles.title}>{box.name}</Text>
      <Text style={styles.body}>
        When your phone asks for a pairing code, type the 6-digit code shown on the box.
      </Text>

      <Text style={styles.label}>Wi-Fi name</Text>
      <TextInput
        style={styles.input}
        value={ssid}
        onChangeText={setSsid}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="My network"
        placeholderTextColor="#55626d"
      />
      <Text style={styles.label}>Password</Text>
      <TextInput
        style={styles.input}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="Leave empty for an open network"
        placeholderTextColor="#55626d"
      />

      <Pressable style={[styles.button, isBusy && styles.buttonBusy]} onPress={send} disabled={isBusy}>
        {isBusy ? <ActivityIndicator color="#0b0f14" /> : <Text style={styles.buttonText}>Send to box</Text>}
      </Pressable>

      {!session && !problem && <Text style={styles.hint}>Connecting to the box…</Text>}
      {status && STATUS_TEXT[status] && <Text style={styles.hint}>{STATUS_TEXT[status]}</Text>}
      {problem && <Text style={styles.problem}>{problem}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0b0f14', padding: 24, paddingTop: 64 },
  link: { color: '#3d8bff', fontSize: 16, marginBottom: 16 },
  title: { color: '#e6f6ff', fontSize: 28, fontWeight: '700', marginBottom: 8 },
  body: { color: '#b8c7d4', fontSize: 16, lineHeight: 22, marginBottom: 24 },
  label: { color: '#b8c7d4', fontSize: 14, marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: '#24303b', borderRadius: 12, color: '#e6f6ff',
    fontSize: 16, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 16,
  },
  hint: { color: '#7d8b97', fontSize: 14, marginBottom: 8 },
  problem: { color: '#ff8a7a', fontSize: 15, marginTop: 8 },
  button: {
    backgroundColor: '#3d8bff', borderRadius: 12, paddingVertical: 14, alignItems: 'center',
    marginTop: 8, marginBottom: 16,
  },
  buttonBusy: { opacity: 0.6 },
  buttonText: { color: '#0b0f14', fontSize: 17, fontWeight: '700' },
});
