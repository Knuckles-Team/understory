import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { loadSettings, saveSettings, type Settings } from '@/src/lib/settings';
import { Button, Card, ErrorBanner, ScreenHeader } from '@/src/components/ui';
import { colors } from '@/src/theme';

type Slot = 'cityUrl' | 'evidenceUrl' | 'marketsUrl';

const SLOTS: { slot: Slot; label: string; hint: string }[] = [
  { slot: 'cityUrl', label: '🏙️ City', hint: 'Arbora City embed bundle URL — the ecosystem as a living city.' },
  { slot: 'evidenceUrl', label: '🧭 Evidence', hint: 'Decision evidence explorer URL — premises, derivations, certificates.' },
  { slot: 'marketsUrl', label: '📈 Markets', hint: 'Markets app URL — assets, charts and strategies (reads only).' },
];

export default function CityScreen() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [slot, setSlot] = useState<Slot>('cityUrl');
  const [draftUrl, setDraftUrl] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    void (async () => {
      const loaded = await loadSettings();
      setSettings(loaded);
      setDraftUrl(loaded.cityUrl);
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
    const next = await saveSettings({ [slot]: draftUrl.trim() });
    setSettings(next);
    setReloadKey((k) => k + 1);
    setError(null);
  }, [settings, slot, draftUrl]);

  const activeUrl = settings ? settings[slot] : '';

  if (!settings) return null;

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Surfaces"
        subtitle="web artifacts hosted by the ecosystem"
        right={
          activeUrl ? (
            <Pressable onPress={() => setReloadKey((k) => k + 1)} hitSlop={8}>
              <Text style={styles.refresh}>⟳</Text>
            </Pressable>
          ) : undefined
        }
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {SLOTS.map((item) => (
          <Pressable
            key={item.slot}
            onPress={() => chooseSlot(item.slot)}
            style={[styles.chip, slot === item.slot && styles.chipActive]}
          >
            <Text style={[styles.chipText, slot === item.slot && styles.chipTextActive]}>{item.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {activeUrl ? (
        <View style={styles.webwrap}>
          <WebView
            key={`${slot}-${reloadKey}`}
            source={{ uri: activeUrl }}
            style={styles.webview}
            javaScriptEnabled
            domStorageEnabled
            allowsInlineMediaPlayback
          />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.setupContent}>
          <Card>
            <Text style={styles.setupTitle}>Point a surface at a hosted artifact</Text>
            <Text style={styles.setupHint}>
              {SLOTS.find((s) => s.slot === slot)?.hint}
            </Text>
            <TextInput
              style={styles.urlInput}
              placeholder="https://…"
              placeholderTextColor={colors.textDim}
              value={draftUrl}
              onChangeText={setDraftUrl}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
            <Button label="Save & open" onPress={() => void persistUrl()} disabled={draftUrl.trim().length === 0} />
            <Text style={styles.setupNote}>
              These surfaces are the same web artifacts Overstory and Axil host. Understory embeds
              them natively; the city embed bundle is built for exactly this kind of host.
            </Text>
          </Card>
          <ErrorBanner error={error} />
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  refresh: { color: colors.accent, fontSize: 20, fontWeight: '700' },
  chips: { gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  chipActive: { backgroundColor: 'rgba(4,189,136,0.15)', borderColor: colors.accent },
  chipText: { color: colors.textDim, fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: colors.accent },
  webwrap: { flex: 1, margin: 12, borderRadius: 14, overflow: 'hidden' },
  webview: { flex: 1, backgroundColor: colors.bg },
  setupContent: { padding: 4 },
  setupTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  setupHint: { color: colors.textDim, fontSize: 12, marginTop: 6, lineHeight: 17 },
  urlInput: {
    color: colors.text,
    fontSize: 13,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.cardStrong,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    marginVertical: 12,
  },
  setupNote: { color: colors.textDim, fontSize: 11, marginTop: 12, lineHeight: 16 },
});
