/**
 * Test APK only (EAS profile "mactest", owner 26 Dec 2026). Before the new website is pushed it exists
 * only on the owner's Mac, so this build asks once for the Mac's address, keeps it on the phone, and then
 * shows the website exactly like the real app. A long press on the logo of the "No internet" screen
 * brings this screen back (the Mac's Wi-Fi address can change). Release builds never show it.
 */
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { loadTestServer, setServer } from '@/api/client';
import { BrandLockup } from '@/components/BrandLockup';
import { normalizeServerInput } from './shell.logic';
import { WebShell } from './WebShell';

const PAPER = '#FBFAF6';
const INK = '#111111';
const GREY = '#5E5E5E';

export function TestServerGate() {
  const [server, setLocal] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    loadTestServer().then((s) => {
      setLocal(s);
      setAsking(!s);
    });
  }, []);

  if (server === null) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={INK} />
      </View>
    );
  }
  if (asking) {
    return (
      <TestServerScreen
        initial={server}
        onSaved={(s) => {
          setLocal(s);
          setAsking(false);
        }}
      />
    );
  }
  // key: a new address starts a fresh WebView on the new site.
  return <WebShell key={server} onChangeServer={() => setAsking(true)} />;
}

function TestServerScreen({ initial, onSaved }: { initial: string; onSaved: (server: string) => void }) {
  const [text, setText] = useState(initial || 'http://192.168.');
  const [error, setError] = useState('');

  const save = async () => {
    const s = normalizeServerInput(text);
    if (!s) {
      setError('Type the Mac address, for example 192.168.1.20 (port 5050 is added).');
      return;
    }
    await setServer(s);
    onSaved(s);
  };

  return (
    <SafeAreaView style={styles.root}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.center}>
        <BrandLockup size={72} />
        <Text style={styles.title}>Test app: website on the Mac</Text>
        <Text style={styles.body}>
          On the Mac, run: ipconfig getifaddr en0{'\n'}Type that address here. The Mac must be running the website with
          QM_HOST=0.0.0.0, on the same Wi-Fi as this phone.
        </Text>
        <TextInput
          value={text}
          onChangeText={(t) => {
            setText(t);
            setError('');
          }}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          onSubmitEditing={save}
          style={styles.input}
          accessibilityLabel="Website address on the Mac"
        />
        {!!error && <Text style={styles.error}>{error}</Text>}
        <Pressable onPress={save} style={styles.button} accessibilityRole="button">
          <Text style={styles.buttonText}>Open</Text>
        </Pressable>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: PAPER, padding: 32, gap: 14 },
  title: { color: INK, fontSize: 22, fontFamily: Platform.select({ android: 'serif', default: 'Georgia' }), textAlign: 'center' },
  body: { color: GREY, fontSize: 15, textAlign: 'center', maxWidth: 460, lineHeight: 22 },
  input: { borderWidth: 1, borderColor: INK, backgroundColor: '#FFFFFF', color: INK, fontSize: 18, minHeight: 48, width: '100%', maxWidth: 460, paddingHorizontal: 12 },
  error: { color: '#B3261E', fontSize: 14, textAlign: 'center' },
  button: { borderWidth: 1, borderColor: '#0C2D52', backgroundColor: '#0C2D52', paddingVertical: 14, paddingHorizontal: 28, minHeight: 48 },
  buttonText: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
});
