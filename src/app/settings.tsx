import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/src/lib/auth/store';
import { loadSettings, saveSettings } from '@/src/lib/settings';
import { getLastRegistryInfo } from '@/src/lib/arbora/client';
import { pingArbora } from '@/src/lib/arbora/ops';
import { getDeployment } from '@/src/lib/config';
import { originOf } from '@/src/lib/auth/discovery';
import { Button, Card, ErrorBanner, MonoText, ScreenHeader, SectionTitle } from '@/src/components/ui';
import { colors } from '@/src/theme';

export default function SettingsScreen() {
  const { email, displayName, signOut } = useAuth();
  const [arboraBase, setArboraBase] = useState('');
  const [cityUrl, setCityUrl] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [marketsUrl, setMarketsUrl] = useState('');
  const [testResult, setTestResult] = useState<string | null>(null);
  const [testError, setTestError] = useState<unknown>(null);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void (async () => {
      const loaded = await loadSettings();
      setArboraBase(loaded.arboraBase);
      setCityUrl(loaded.cityUrl);
      setEvidenceUrl(loaded.evidenceUrl);
      setMarketsUrl(loaded.marketsUrl);
    })();
  }, []);

  const persist = useCallback(async () => {
    setSaving(true);
    try {
      const next = await saveSettings({
        arboraBase: arboraBase.trim(),
        cityUrl: cityUrl.trim(),
        evidenceUrl: evidenceUrl.trim(),
        marketsUrl: marketsUrl.trim(),
      });
      setArboraBase(next.arboraBase);
    } finally {
      setSaving(false);
    }
  }, [arboraBase, cityUrl, evidenceUrl, marketsUrl]);

  const test = useCallback(async () => {
    setTesting(true);
    setTestResult(null);
    setTestError(null);
    try {
      await pingArbora();
      const info = getLastRegistryInfo();
      setTestResult(
        `Connected.${info.digest ? ` Registry digest ${info.digest.slice(0, 12)}…` : ''}${info.apiVersion ? ` (api ${info.apiVersion})` : ''}`,
      );
    } catch (err) {
      setTestError(err);
    } finally {
      setTesting(false);
    }
  }, []);

  const confirmSignOut = useCallback(() => {
    Alert.alert('Sign out', 'Tokens are removed from secure storage. Sign back in anytime.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
    ]);
  }, [signOut]);

  const registry = getLastRegistryInfo();

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Settings"
        onBack={() => router.back()}
        right={
          <Pressable onPress={() => void persist()} hitSlop={8}>
            <Text style={styles.saveText}>{saving ? '…' : 'Save'}</Text>
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SectionTitle>Identity</SectionTitle>
        <Card>
          <Text style={styles.identityName}>{displayName ?? email ?? 'Signed in'}</Text>
          {email ? <Text style={styles.identityEmail}>{email}</Text> : null}
          <MonoText style={styles.clientLine}>
            identity provider · {originOf(getDeployment().oidcIssuer)}
          </MonoText>
          <Button label="Sign out" tone="red" onPress={confirmSignOut} style={styles.signOutBtn} />
        </Card>

        <SectionTitle>Connection</SectionTitle>
        <Card>
          <Text style={styles.label}>Arbora door URL (empty uses the door of this build)</Text>
          <TextInput
            style={styles.input}
            value={arboraBase}
            onChangeText={setArboraBase}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            placeholder={getDeployment().arboraUrl}
            placeholderTextColor={colors.textDim}
          />
          <Button label="Test connection" onPress={() => void test()} busy={testing} tone="ghost" />
          {testResult ? <Text style={styles.testOk}>{testResult}</Text> : null}
          <ErrorBanner error={testError} />
        </Card>

        <SectionTitle>Hosted surfaces</SectionTitle>
        <Card>
          <Text style={styles.label}>Arbora City URL</Text>
          <TextInput style={styles.input} value={cityUrl} onChangeText={setCityUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://…" placeholderTextColor={colors.textDim} />
          <Text style={styles.label}>Decision evidence URL</Text>
          <TextInput style={styles.input} value={evidenceUrl} onChangeText={setEvidenceUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://…" placeholderTextColor={colors.textDim} />
          <Text style={styles.label}>Markets URL</Text>
          <TextInput style={styles.input} value={marketsUrl} onChangeText={setMarketsUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://…" placeholderTextColor={colors.textDim} />
        </Card>

        <SectionTitle>About</SectionTitle>
        <Card>
          <Text style={styles.aboutLine}>Understory 0.1.0 — the mobile surface.</Text>
          <Text style={styles.aboutLine}>
            Every read and effect flows through operations served by Arbora. Effects keep
            preview, confirm and idempotency semantics.
          </Text>
          {registry.digest ? (
            <MonoText style={styles.digestLine} selectable>
              registry {registry.digest.slice(0, 16)}…
            </MonoText>
          ) : null}
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingBottom: 48 },
  saveText: { color: colors.accent, fontSize: 15, fontWeight: '700' },
  identityName: { color: colors.text, fontSize: 16, fontWeight: '700' },
  identityEmail: { color: colors.textDim, fontSize: 12, marginTop: 2 },
  clientLine: { marginTop: 8 },
  signOutBtn: { marginTop: 14 },
  label: { color: colors.textDim, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6, marginTop: 8 },
  input: {
    color: colors.text,
    fontSize: 13,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.cardStrong,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    marginBottom: 10,
  },
  testOk: { color: colors.green, fontSize: 12, marginTop: 8 },
  aboutLine: { color: colors.textDim, fontSize: 12, lineHeight: 18, marginTop: 4 },
  digestLine: { marginTop: 8 },
});
