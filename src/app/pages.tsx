import { useCallback, useEffect, useState } from 'react';
import { router } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { originOf } from '@/src/lib/auth/discovery';
import { shouldStartLoad } from '@/src/lib/planet/page';
import { checkSurfaceUrl, getArboraBase, loadSettings, saveSettings, type Settings } from '@/src/lib/settings';
import { Button, Card, ErrorBanner, Hint, IconButton, Screen, ScreenHeader, TextField, Tile } from '@/src/components/ui';
import { useStyles, type Theme } from '@/src/theme';

type Slot = 'evidenceUrl' | 'marketsUrl';

const SLOTS: { slot: Slot; label: string; hint: string }[] = [
  { slot: 'evidenceUrl', label: 'Evidence', hint: 'The decision evidence page: premises, derivations and certificates.' },
  { slot: 'marketsUrl', label: 'Markets', hint: 'The markets page: assets, charts and strategies, read only.' },
];

export default function PagesScreen() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [slot, setSlot] = useState<Slot>('evidenceUrl');
  const [draftUrl, setDraftUrl] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [doorOrigin, setDoorOrigin] = useState('');

  useEffect(() => {
    void (async () => {
      const loaded = await loadSettings();
      setSettings(loaded);
      setDraftUrl(loaded.evidenceUrl);
      setDoorOrigin(originOf(await getArboraBase()));
    })();
  }, []);

  const chooseSlot = useCallback(
    (next: Slot) => {
      setSlot(next);
      if (settings) setDraftUrl(settings[next]);
      setError(null);
    },
    [settings],
  );

  const persistUrl = useCallback(async () => {
    if (!settings) return;
    try {
      // A surface outside the door's origin is refused and never loaded.
      const checked = await checkSurfaceUrl(draftUrl);
      const next = await saveSettings({ [slot]: checked });
      setSettings(next);
      setReloadKey((k) => k + 1);
      setError(null);
    } catch (err) {
      setError(err);
    }
  }, [settings, slot, draftUrl]);

  const activeUrl = settings ? settings[slot] : '';

  const styles = useStyles(makeStyles);

  if (!settings) return null;

  const hostOf = (url: string) => {
    try {
      return new URL(url).host;
    } catch {
      return url;
    }
  };

  return (
    <Screen>
      <ScreenHeader
        title="Pages"
        subtitle="The evidence and the markets"
        onBack={() => router.back()}
        right={
          activeUrl ? <IconButton icon="refresh-cw" label="Load the page again" onPress={() => setReloadKey((k) => k + 1)} /> : undefined
        }
      />
      <View style={styles.tiles}>
        {SLOTS.map((item) => (
          <View key={item.slot} style={styles.tileCell}>
            <Tile
              title={item.label}
              state={settings[item.slot] ? hostOf(settings[item.slot]) : 'Not chosen'}
              selected={slot === item.slot}
              onPress={() => chooseSlot(item.slot)}
            />
          </View>
        ))}
      </View>

      {activeUrl ? (
        <View style={styles.webwrap}>
          <WebView
            key={`${slot}-${reloadKey}`}
            source={{ uri: activeUrl }}
            style={styles.webview}
            javaScriptEnabled
            domStorageEnabled
            allowsInlineMediaPlayback
            originWhitelist={doorOrigin ? [doorOrigin, 'understory://*'] : ['http://*', 'https://*', 'understory://*']}
            onShouldStartLoadWithRequest={({ url }) => shouldStartLoad(url)}
          />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.setupContent}>
          <Card>
            <Text style={styles.setupTitle}>Where is this page?</Text>
            <Hint>{SLOTS.find((s) => s.slot === slot)?.hint}</Hint>
            <TextField
              placeholder="https://…"
              accessibilityLabel="Surface URL"
              value={draftUrl}
              onChangeText={setDraftUrl}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
            <Button label="Save & open" onPress={() => void persistUrl()} disabled={draftUrl.trim().length === 0} />
            <Hint>The browser shows the same page.</Hint>
          </Card>
          <ErrorBanner error={error} />
        </ScrollView>
      )}
    </Screen>
  );
}

function makeStyles(t: Theme) {
  return {
    tiles: { flexDirection: 'row' as const, gap: t.space[2], paddingHorizontal: t.space[4], paddingTop: t.space[3] },
    tileCell: { flex: 1 },
    webwrap: {
      flex: 1,
      margin: t.space[4],
      borderRadius: t.radius.surface,
      borderColor: t.color.border,
      borderWidth: 1,
      overflow: 'hidden' as const,
    },
    webview: { flex: 1, backgroundColor: t.color.background },
    setupContent: { paddingVertical: t.space[2] },
    setupTitle: { ...t.type('title', 'semibold'), color: t.color.cardForeground },
  };
}
