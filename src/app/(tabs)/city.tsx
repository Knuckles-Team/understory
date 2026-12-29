import { useCallback, useEffect, useState } from 'react';
import { router } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { originOf } from '@/src/lib/auth/discovery';
import {
  notePendingPlanetLink,
  notePlanetLinkRefusal,
  parsePlanetLink,
  planetRoutePath,
} from '@/src/lib/planet/link';
import { checkSurfaceUrl, getArboraBase, loadSettings, saveSettings, type Settings } from '@/src/lib/settings';
import { Button, Card, ErrorBanner, Hint, IconButton, Screen, ScreenHeader, SettingsButton, TextField, Tile } from '@/src/components/ui';
import { useStyles, type Theme } from '@/src/theme';

type Slot = 'cityUrl' | 'evidenceUrl' | 'marketsUrl';

const SLOTS: { slot: Slot; label: string; hint: string }[] = [
  { slot: 'cityUrl', label: 'City', hint: 'The Arbora City page: the ecosystem as a living city.' },
  { slot: 'evidenceUrl', label: 'Evidence', hint: 'The decision evidence page: premises, derivations and certificates.' },
  { slot: 'marketsUrl', label: 'Markets', hint: 'The markets page: assets, charts and strategies, read only.' },
];

/** A planet link claims the planet host and nothing else. */
const PLANET_URL = /^understory:\/\/planet(?=[/?]|$)/i;
const PLANET_SCHEME = /^understory:\/\//i;

/**
 * The City page hands a planet link to the app (UNDERSTORY-SURFACES-R030.7):
 * the page's button opens `understory://planet?…` and the app opens its own
 * planet screen for exactly those three values, through the same seam the
 * system's door uses. The link never loads in the page, and the app shows
 * and logs no part of a refused link. Any other link of the scheme never
 * loads in the page either; a page origin loads as usual.
 */
function shouldStartLoad(url: string): boolean {
  if (!PLANET_SCHEME.test(url)) return true;
  if (!PLANET_URL.test(url)) return false;
  const parsed = parsePlanetLink(url);
  if (!parsed.ok) {
    notePlanetLinkRefusal();
    router.push('/');
    return false;
  }
  notePendingPlanetLink(parsed.link);
  router.push(planetRoutePath(parsed.link));
  return false;
}

export default function CityScreen() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [slot, setSlot] = useState<Slot>('cityUrl');
  const [draftUrl, setDraftUrl] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [doorOrigin, setDoorOrigin] = useState('');

  useEffect(() => {
    void (async () => {
      const loaded = await loadSettings();
      setSettings(loaded);
      setDraftUrl(loaded.cityUrl);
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
        title="Surfaces"
        subtitle="Web pages hosted by the ecosystem"
        right={
          <>
            {activeUrl ? <IconButton icon="refresh-cw" label="Reload surface" onPress={() => setReloadKey((k) => k + 1)} /> : null}
            <SettingsButton />
          </>
        }
      />
      <View style={styles.tiles}>
        {SLOTS.map((item) => (
          <View key={item.slot} style={styles.tileCell}>
            <Tile
              title={item.label}
              state={settings[item.slot] ? hostOf(settings[item.slot]) : 'Not set'}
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
            <Text style={styles.setupTitle}>Point this surface at a hosted page</Text>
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
            <Hint>These are the same web pages the browser and desktop apps host.</Hint>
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
