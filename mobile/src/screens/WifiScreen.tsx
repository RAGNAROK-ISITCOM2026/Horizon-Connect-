import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';

import { BoxSession, FoundBox, describeError } from '../ble/boxConnection';
import { BoxStatus, FINAL_STATUSES, WifiNetwork, findCredentialsProblem } from '../ble/protocol';
import { getPhoneWifiName } from '../phone/currentWifi';
import { forgetPassword, loadPassword, savePassword } from '../phone/savedPasswords';
import { NetworkList } from './NetworkList';

// What the box is doing, in words. Final results are shown by ResultScreen instead.
const STATUS_TEXT: Partial<Record<BoxStatus, string>> = {
  waiting: 'Connected to the box.',
  paired: 'Paired with the box.',
  connecting: 'The box is joining the network…',
  rejected: 'The box refused: this phone is not paired. Go back and tap the box again.',
  bad_request: 'The box refused these details. Check the name and password.',
};

interface Props {
  box: FoundBox;
  onResult: (status: BoxStatus, ssid: string) => void;
  onBack: () => void;
}

export function WifiScreen({ box, onResult, onBack }: Props) {
  const { session, status, problem, setProblem } = useBoxSession(box);
  const choice = useNetworkChoice(session, setProblem);
  const [isSending, setIsSending] = useState(false);

  // Only a new status from the box finishes the screen, not typing in the fields.
  useEffect(() => {
    if (!status || !FINAL_STATUSES.includes(status)) {
      return;
    }
    const finish = () => onResult(status, choice.ssid);
    if (status === 'connected' && choice.password) {
      // The result of the save is ignored on purpose: see savePassword() (fails open).
      void savePassword(choice.ssid, choice.password).then(finish);
    } else {
      finish();
    }
  }, [status]);

  async function send() {
    const credentials = { ssid: choice.ssid, password: choice.isOpenNetwork ? '' : choice.password };
    const issue = findCredentialsProblem(credentials);
    if (issue || !session) {
      setProblem(issue);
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

  async function forgetSaved() {
    if (!(await choice.forgetSavedPassword())) {
      setProblem('Could not delete the saved password.');
    }
  }

  const isPaired = choice.networks !== null;
  const isBusy = isSending || status === 'connecting';
  const isPhoneNetworkMissing = choice.phoneSsid !== null && choice.networks !== null
    && !choice.networks.some((network) => network.ssid === choice.phoneSsid);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Pressable onPress={onBack}>
        <Text style={styles.link}>‹ Back</Text>
      </Pressable>
      <Text style={styles.title}>{box.name}</Text>
      <Text style={styles.body}>Your phone will ask for a pairing code: type the 6-digit code shown on the box.</Text>

      <Text style={styles.label}>Wi-Fi networks the box can see</Text>
      {choice.networks === null ? (
        !problem && <Text style={styles.hint}>{session ? 'Pairing… type the code from the box in the popup.' : 'Connecting to the box…'}</Text>
      ) : (
        <NetworkList
          networks={choice.networks}
          selectedSsid={choice.isOther ? null : choice.ssid}
          isOtherSelected={choice.isOther}
          onSelect={choice.chooseNetwork}
          onSelectOther={choice.chooseOther}
        />
      )}
      {isPhoneNetworkMissing && (
        <Text style={styles.hint}>
          Your phone's network "{choice.phoneSsid}" isn't in the list. It may be 5 GHz, which the box can't use.
        </Text>
      )}

      {choice.isOther && (
        <TextInput
          style={styles.input} value={choice.ssid} onChangeText={choice.setSsid}
          autoCapitalize="none" autoCorrect={false} placeholder="Network name" placeholderTextColor="#55626d"
        />
      )}
      {!choice.isOpenNetwork && (choice.isOther || choice.ssid !== '') && (
        <>
          <TextInput
            style={styles.input} value={choice.password} onChangeText={choice.setPassword} secureTextEntry
            autoCapitalize="none" autoCorrect={false} placeholder="Password" placeholderTextColor="#55626d"
          />
          {choice.hasSavedPassword && (
            <Pressable onPress={forgetSaved}>
              <Text style={styles.link}>Saved password filled in · Forget it</Text>
            </Pressable>
          )}
        </>
      )}

      {isPaired && (
        <Pressable style={[styles.button, isBusy && styles.buttonBusy]} onPress={send} disabled={isBusy}>
          {isBusy ? <ActivityIndicator color="#0b0f14" /> : <Text style={styles.buttonText}>Send to box</Text>}
        </Pressable>
      )}

      {status && STATUS_TEXT[status] && <Text style={styles.hint}>{STATUS_TEXT[status]}</Text>}
      {problem && <Text style={styles.problem}>{problem}</Text>}
    </ScrollView>
  );
}

/** Connects to the box while the screen is open and follows its status. */
function useBoxSession(box: FoundBox) {
  const [session, setSession] = useState<BoxSession | null>(null);
  const [status, setStatus] = useState<BoxStatus | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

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

  return { session, status, problem, setProblem };
}

/**
 * Pairs with the box, then holds its network list, which network is chosen, and its (saved) password.
 * networks stays null until pairing succeeds, and the screen shows nothing to send until then.
 */
function useNetworkChoice(session: BoxSession | null, onFailure: (message: string) => void) {
  const [networks, setNetworks] = useState<WifiNetwork[] | null>(null);
  const [phoneSsid, setPhoneSsid] = useState<string | null>(null);
  const [isOther, setIsOther] = useState(false);
  const [ssid, setSsid] = useState('');
  const [password, setPassword] = useState('');
  const [hasSavedPassword, setHasSavedPassword] = useState(false);

  async function chooseNetwork(name: string) {
    setIsOther(false);
    setSsid(name);
    const saved = await loadPassword(name);
    setPassword(saved ?? '');
    setHasSavedPassword(saved !== null);
  }

  function chooseOther() {
    setIsOther(true);
    setSsid('');
    setPassword('');
    setHasSavedPassword(false);
  }

  async function forgetSavedPassword(): Promise<boolean> {
    const isForgotten = await forgetPassword(ssid);
    if (isForgotten) {
      setPassword('');
      setHasSavedPassword(false);
    }
    return isForgotten;
  }

  useEffect(() => {
    if (!session) {
      return;
    }
    let isMounted = true;
    void (async () => {
      let list: WifiNetwork[];
      // Fails closed: if pairing fails, nothing can be sent; the user goes back and taps the box again.
      try {
        list = await session.pairAndReadNetworks();
      } catch (error: unknown) {
        if (isMounted) {
          onFailure(describeError(error));
        }
        return;
      }
      if (!isMounted) {
        return;
      }
      setNetworks(list);
      const phone = await getPhoneWifiName().catch(() => null); // fails open: nothing pre-selected
      if (isMounted && phone) {
        setPhoneSsid(phone);
        if (list.some((network) => network.ssid === phone)) {
          await chooseNetwork(phone);
        }
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [session]);

  const isOpenNetwork = !isOther && (networks?.find((network) => network.ssid === ssid)?.isOpen ?? false);
  return {
    networks, phoneSsid, isOther, ssid, password, hasSavedPassword, isOpenNetwork,
    setSsid, setPassword, chooseNetwork, chooseOther, forgetSavedPassword,
  };
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0b0f14' },
  content: { padding: 24, paddingTop: 64, paddingBottom: 48 },
  link: { color: '#3d8bff', fontSize: 15, marginBottom: 16 },
  title: { color: '#e6f6ff', fontSize: 28, fontWeight: '700', marginBottom: 8 },
  body: { color: '#b8c7d4', fontSize: 16, lineHeight: 22, marginBottom: 24 },
  label: { color: '#b8c7d4', fontSize: 14, marginBottom: 8 },
  input: {
    borderWidth: 1, borderColor: '#24303b', borderRadius: 12, color: '#e6f6ff',
    fontSize: 16, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 12,
  },
  hint: { color: '#7d8b97', fontSize: 14, marginBottom: 12 },
  problem: { color: '#ff8a7a', fontSize: 15, marginTop: 8 },
  button: {
    backgroundColor: '#3d8bff', borderRadius: 12, paddingVertical: 14, alignItems: 'center',
    marginTop: 8, marginBottom: 16,
  },
  buttonBusy: { opacity: 0.6 },
  buttonText: { color: '#0b0f14', fontSize: 17, fontWeight: '700' },
});
