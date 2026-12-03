import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { BoxSession, FoundBox, describeError } from '../ble/boxConnection';
import {
  BoxStatus, FINAL_STATUSES, PhonePairing, WifiNetwork, findCodeProblem, findCredentialsProblem,
} from '../ble/protocol';
import { getPhoneWifiName } from '../phone/currentWifi';
import { forgetRememberedBox, getPhoneId, loadRememberedBox, rememberBox } from '../phone/pairingMemory';
import { forgetPassword, loadPassword, savePassword } from '../phone/savedPasswords';
import { colors, space, type } from '../theme/tokens';
import { Button, TextLink } from '../ui/Button';
import { Field } from '../ui/Field';
import { GlyphStrip } from '../ui/GlyphStrip';
import { Panel } from '../ui/Panel';
import { Screen } from '../ui/Screen';
import { Body, DotTitle, MonoLabel, Problem } from '../ui/typography';
import { NetworkList } from './NetworkList';

// What the box is doing, in words. Final results are shown by ResultScreen instead.
const STATUS_TEXT: Partial<Record<BoxStatus, string>> = {
  waiting: 'Connecté à la boîte.',
  paired: 'Appairé avec la boîte.',
  connecting: 'La boîte rejoint le réseau…',
  rejected: 'La boîte ne reconnaît plus ce téléphone. Saisissez le code affiché sur la boîte et renvoyez.',
  wrong_code: 'Code incorrect. Vérifiez les 6 chiffres sur la boîte et renvoyez.',
  too_many_tries: 'Trop de codes incorrects. Fermez PAIRING sur la boîte, rouvrez-le pour un nouveau code, puis revenez ici.',
  bad_request: 'La boîte a refusé ces informations. Vérifiez le nom et le mot de passe.',
};

interface Props {
  box: FoundBox;
  onResult: (status: BoxStatus, ssid: string) => void;
  onBack: () => void;
}

export function WifiScreen({ box, onResult, onBack }: Props) {
  const { session, status, problem, setProblem, isDisconnected, reconnect } = useBoxSession(box);
  const choice = useNetworkChoice(session, setProblem);
  const pairing = useBoxPairing(box, status);
  const [isSending, setIsSending] = useState(false);

  function finishWith(result: BoxStatus) {
    const finish = () => onResult(result, choice.ssid);
    if (result === 'connected' && choice.password) {
      // The result of the save is ignored on purpose: see savePassword() (fails open).
      void savePassword(choice.ssid, choice.password).then(finish);
    } else {
      finish();
    }
  }

  // Only a new status from the box finishes the screen, not typing in the fields.
  useEffect(() => {
    if (status && FINAL_STATUSES.includes(status)) {
      finishWith(status);
    }
  }, [status]);

  async function send() {
    const credentials = { ssid: choice.ssid, password: choice.isOpenNetwork ? '' : choice.password };
    const issue = findCredentialsProblem(credentials) ?? (pairing.needsCode ? findCodeProblem(pairing.code) : null);
    if (issue || !session) {
      setProblem(issue);
      return;
    }
    setProblem(null);
    setIsSending(true);
    try {
      await session.sendWifi(credentials, await pairing.makePairing());
    } catch (error: unknown) {
      setProblem(describeError(error));
    } finally {
      setIsSending(false);
    }
  }

  async function forgetSaved() {
    if (!(await choice.forgetSavedPassword())) {
      setProblem('Impossible de supprimer le mot de passe enregistré.');
    }
  }

  const isReady = choice.networks !== null && !isDisconnected;
  // The box turns Bluetooth off while it joins (it can't run both radios at once), so a disconnect
  // right after "connecting" is expected: only the box's screen shows the result.
  const isJoining = isDisconnected && status === 'connecting';
  const isBusy = isSending || status === 'connecting';
  const isPhoneNetworkMissing = choice.phoneSsid !== null && choice.networks !== null
    && !choice.networks.some((network) => network.ssid === choice.phoneSsid);

  const showsIdleStatus = !isJoining && status !== null && STATUS_TEXT[status] !== undefined;

  return (
    <Screen>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <TextLink onPress={onBack}>‹ Retour</TextLink>
        <MonoLabel style={styles.kicker}>Horizon Connect · étape 2 / 3</MonoLabel>
        <DotTitle style={styles.title}>{box.name}</DotTitle>
        <Body style={styles.lede}>
          {pairing.needsCode
            ? 'Première fois avec cette boîte : saisissez le code à 6 chiffres affiché sur son écran.'
            : 'Cette boîte connaît votre téléphone : pas besoin de code.'}
        </Body>
        {isReady && pairing.needsCode && (
          <Field
            label="Code de la boîte" value={pairing.code} onChangeText={pairing.setCode} keyboardType="number-pad"
            maxLength={6} placeholder="000000"
          />
        )}

        <MonoLabel style={styles.sectionLabel}>Réseaux Wi-Fi vus par la boîte</MonoLabel>
        {choice.networks === null ? (
          !problem && (
            <View style={styles.loading}>
              <GlyphStrip dots={12} isRunning accessibilityLabel="Lecture des réseaux en cours" />
              <MonoLabel style={styles.loadingLabel}>{session ? 'Lecture des réseaux…' : 'Connexion à la boîte…'}</MonoLabel>
            </View>
          )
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
          <Body style={styles.hint}>
            Le réseau de votre téléphone « {choice.phoneSsid} » n’est pas dans la liste. C’est peut-être du 5 GHz,
            que la boîte ne peut pas utiliser.
          </Body>
        )}

        {choice.isOther && (
          <Field
            label="Nom du réseau" value={choice.ssid} onChangeText={choice.setSsid}
            autoCapitalize="none" autoCorrect={false} placeholder="Nom exact du Wi-Fi"
          />
        )}
        {!choice.isOpenNetwork && (choice.isOther || choice.ssid !== '') && (
          <>
            <Field
              label="Mot de passe" value={choice.password} onChangeText={choice.setPassword} secureTextEntry
              autoCapitalize="none" autoCorrect={false} placeholder="Mot de passe du Wi-Fi"
            />
            {choice.hasSavedPassword && (
              <TextLink onPress={forgetSaved}>Mot de passe enregistré rempli · L’oublier</TextLink>
            )}
          </>
        )}

        {isReady && (
          <View style={styles.send}>
            <Button variant="action" label="Envoyer à la boîte" onPress={send} isBusy={isBusy} />
            {isBusy && <GlyphStrip dots={18} isRunning accessibilityLabel="Envoi en cours" />}
          </View>
        )}

        {isJoining && (
          <Panel isLive>
            <MonoLabel style={styles.liveLabel}>Envoyé</MonoLabel>
            <Body style={styles.joiningBody}>
              La boîte a coupé son Bluetooth pour rejoindre « {choice.ssid} ». Regardez son écran.
            </Body>
            <Button variant="action" label="Elle affiche WIFI OK" onPress={() => finishWith('connected')} />
            <TextLink onPress={reconnect}>Elle affiche une erreur : se reconnecter pour voir pourquoi</TextLink>
            <MonoLabel style={styles.joiningHint}>Attendez le résultat sur la boîte avant de vous reconnecter.</MonoLabel>
          </Panel>
        )}
        {showsIdleStatus && status && <MonoLabel style={styles.status}>{STATUS_TEXT[status]}</MonoLabel>}
        {isDisconnected && !isJoining && (
          <TextLink onPress={reconnect}>La boîte s’est déconnectée. Son écran PAIRING est-il ouvert ? Toucher pour se reconnecter</TextLink>
        )}
        {problem && <Problem>{problem}</Problem>}
      </ScrollView>
    </Screen>
  );
}

/** Connects to the box while the screen is open and follows its status. */
function useBoxSession(box: FoundBox) {
  const [session, setSession] = useState<BoxSession | null>(null);
  const [status, setStatus] = useState<BoxStatus | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [isDisconnected, setIsDisconnected] = useState(false);
  const [attempt, setAttempt] = useState(0); // bumped by reconnect() to open a new connection

  useEffect(() => {
    let isMounted = true;
    let opened: BoxSession | null = null;
    BoxSession.open(
      box,
      (next) => isMounted && setStatus(next),
      () => isMounted && setIsDisconnected(true),
    )
      .then((newSession) => {
        if (!isMounted) {
          void newSession.close();
          return;
        }
        opened = newSession;
        setSession(newSession);
      })
      .catch((error: unknown) => {
        if (isMounted) {
          setProblem(describeError(error));
          setIsDisconnected(true);
        }
      });
    return () => {
      isMounted = false;
      void opened?.close();
    };
  }, [box, attempt]);

  function reconnect() {
    setProblem(null);
    setIsDisconnected(false);
    setSession(null);
    setAttempt((count) => count + 1);
  }

  return { session, status, problem, setProblem, isDisconnected, reconnect };
}

/**
 * The box's network list, which network is chosen, and its (saved) password.
 * networks stays null until the list is read, and the screen shows nothing to send until then.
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
    // After a reconnect the list is kept, so the chosen network and typed password stay.
    if (!session || networks !== null) {
      return;
    }
    let isMounted = true;
    void (async () => {
      let list: WifiNetwork[];
      // Fails closed: if the list can't be read the connection is broken; the user goes back and taps the box again.
      try {
        list = await session.readNetworks();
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

/** In-app pairing: the code is needed until the box remembers this phone. */
function useBoxPairing(box: FoundBox, status: BoxStatus | null) {
  const [isRemembered, setIsRemembered] = useState<boolean | null>(null); // null while loading
  const [code, setCode] = useState('');

  useEffect(() => {
    let isMounted = true;
    void loadRememberedBox().then((remembered) => isMounted && setIsRemembered(remembered?.id === box.id));
    return () => {
      isMounted = false;
    };
  }, [box]);

  useEffect(() => {
    if (status === 'paired') {
      void rememberBox(box); // fails open, see rememberBox()
      setIsRemembered(true);
    } else if (status === 'rejected') {
      // The box forgot this phone (FORGET WIFI on the box): ask for the code again. The result of
      // forgetting is ignored: at worst the next send without a code is rejected once more.
      void forgetRememberedBox();
      setIsRemembered(false);
    }
  }, [status]);

  async function makePairing(): Promise<PhonePairing> {
    return { phoneId: await getPhoneId(), code: isRemembered === true ? null : code };
  }

  return { needsCode: isRemembered !== true, code, setCode, makePairing };
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { padding: space.gutter, paddingTop: space.top, paddingBottom: 48 },
  kicker: { marginTop: 12, marginBottom: 14 },
  title: { marginBottom: 12 },
  lede: { fontSize: type.lede.fontSize, lineHeight: type.lede.lineHeight, marginBottom: 24 },
  sectionLabel: { marginTop: 8, marginBottom: 10 },
  loading: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  loadingLabel: { marginLeft: 12 },
  hint: { marginBottom: 14 },
  send: { marginTop: 8, marginBottom: 16 },
  liveLabel: { color: colors.oled, marginBottom: 6 },
  joiningBody: { marginBottom: 14 },
  joiningHint: { marginTop: 8 },
  status: { marginTop: 4, marginBottom: 12, textTransform: 'none', letterSpacing: 0.4, fontSize: 12 },
});
