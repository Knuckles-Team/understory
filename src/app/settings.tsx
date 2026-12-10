import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/src/lib/auth/store';
import { loadSettings, saveSettings } from '@/src/lib/settings';
import { getLastRegistryInfo } from '@/src/lib/arbora/client';
import { pingArbora } from '@/src/lib/arbora/ops';
import { getDeployment } from '@/src/lib/config';
import { originOf } from '@/src/lib/auth/discovery';
import {
  Button,
  Card,
  ErrorBanner,
  FieldLabel,
  Hint,
  Icon,
  MonoText,
  Screen,
  ScreenHeader,
  SectionTitle,
  TextField,
} from '@/src/components/ui';
import { useStyles, useThemeState, type Appearance, type Theme } from '@/src/theme';

const APPEARANCES: { value: Appearance; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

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

  const styles = useStyles(makeStyles);
  const { theme, appearance, setAppearance } = useThemeState();

  return (
    <Screen>
      <ScreenHeader
        title="Settings"
        onBack={() => router.back()}
        right={
          <Pressable onPress={() => void persist()} hitSlop={8} accessibilityRole="button" style={styles.saveBtn}>
            <Text style={styles.saveText}>{saving ? 'Saving…' : 'Save'}</Text>
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SectionTitle>Identity</SectionTitle>
        <Card>
          <Text style={styles.identityName}>{displayName ?? email ?? 'Signed in'}</Text>
          {email ? <Text style={styles.identityEmail}>{email}</Text> : null}
          <MonoText>identity provider · {originOf(getDeployment().oidcIssuer)}</MonoText>
          <Button label="Sign out" icon="log-out" variant="destructive" onPress={confirmSignOut} style={styles.signOutBtn} />
        </Card>

        <SectionTitle>Appearance</SectionTitle>
        <Card>
          <View style={styles.segment} accessibilityRole="radiogroup">
            {APPEARANCES.map((item) => {
              const selected = appearance === item.value;
              return (
                <Pressable
                  key={item.value}
                  onPress={() => void setAppearance(item.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={[styles.segmentItem, selected && styles.segmentSelected]}
                >
                  <Text style={[styles.segmentText, selected && styles.segmentTextSelected]}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Hint>System follows the light or dark setting of the phone.</Hint>
        </Card>

        <SectionTitle>Connection</SectionTitle>
        <Card>
          <FieldLabel>Arbora door URL (empty uses the door of this build)</FieldLabel>
          <TextField
            value={arboraBase}
            onChangeText={setArboraBase}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            placeholder={getDeployment().arboraUrl}
          />
          <Button label="Test connection" variant="neutral" icon="activity" onPress={() => void test()} busy={testing} />
          {testResult ? (
            <View style={styles.testOk} accessibilityLiveRegion="polite">
              <Icon name="check-circle" size={16} color={theme.color.statusSuccess} />
              <Text style={styles.testOkText}>{testResult}</Text>
            </View>
          ) : null}
          <ErrorBanner error={testError} />
        </Card>

        <SectionTitle>Hosted surfaces</SectionTitle>
        <Card>
          <FieldLabel>Arbora City URL</FieldLabel>
          <TextField value={cityUrl} onChangeText={setCityUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://…" />
          <FieldLabel>Decision evidence URL</FieldLabel>
          <TextField value={evidenceUrl} onChangeText={setEvidenceUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://…" />
          <FieldLabel>Markets URL</FieldLabel>
          <TextField value={marketsUrl} onChangeText={setMarketsUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://…" />
        </Card>

        <SectionTitle>About</SectionTitle>
        <Card>
          <Text style={styles.aboutTitle}>Understory 0.1.0</Text>
          <Hint>Every read and effect goes through operations served by Arbora. Effects keep preview, confirm and idempotency.</Hint>
          {registry.digest ? <MonoText selectable>registry {registry.digest.slice(0, 16)}…</MonoText> : null}
        </Card>
      </ScrollView>
    </Screen>
  );
}

function makeStyles(t: Theme) {
  const c = t.color;
  return {
    content: { paddingBottom: t.space[8] * 1.5 },
    saveBtn: {
      minHeight: t.target.comfortable,
      justifyContent: 'center' as const,
      paddingHorizontal: t.space[4],
      borderRadius: t.radius.control,
      backgroundColor: c.buttonPrimary,
    },
    saveText: { ...t.type('ui', 'medium'), color: c.primaryForeground },
    identityName: { ...t.type('title', 'semibold'), color: c.cardForeground },
    identityEmail: { ...t.type('ui'), color: c.mutedForeground },
    signOutBtn: { marginTop: t.space[2], alignSelf: 'flex-start' as const },
    segment: { flexDirection: 'row' as const, gap: t.space[1], backgroundColor: c.muted, borderRadius: t.radius.control, padding: t.space[1] },
    segmentItem: {
      flex: 1,
      minHeight: t.target.comfortable - t.space[2],
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      borderRadius: t.radius.control - 2,
    },
    segmentSelected: { backgroundColor: c.card, borderColor: c.input, borderWidth: 1 },
    segmentText: { ...t.type('ui'), color: c.mutedForeground },
    segmentTextSelected: { ...t.type('ui', 'medium'), color: c.foreground },
    testOk: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: t.space[2] },
    testOkText: { ...t.type('ui'), color: c.statusSuccess, flexShrink: 1 },
    aboutTitle: { ...t.type('ui', 'semibold'), color: c.cardForeground },
  };
}
