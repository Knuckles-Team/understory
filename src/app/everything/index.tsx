import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { useRead, useWide } from '@/src/components/page';
import { OperationRunner } from '@/src/components/operation';
import { ErrorBanner, Hint, LoadingState, Screen, ScreenHeader, SectionTitle, TextField } from '@/src/components/ui';
import { loadCatalog, recentOperations, type Operation } from '@/src/lib/arbora/catalog';
import { operationWords } from '@/src/lib/words';
import { useStyles, type Theme } from '@/src/theme';

type Item = { key: string; head: string } | { key: string; operation: Operation };

const areaWords = (area: string) => operationWords(area);

/** Recently used on top, then every operation under its area; search cuts both. */
export function items(operations: Operation[], search: string, recent: string[]): Item[] {
  const words = search.trim().toLowerCase();
  const found = words
    ? operations.filter((one) => `${one.id} ${one.title}`.toLowerCase().includes(words))
    : operations;
  const out: Item[] = [];
  const used = words ? [] : recent.flatMap((id) => found.filter((one) => one.id === id));
  if (used.length > 0) {
    out.push({ key: 'recent', head: 'Recently used' });
    out.push(...used.map((operation) => ({ key: `recent:${operation.id}`, operation })));
  }
  let area = '';
  for (const operation of found) {
    if (operation.area !== area) {
      area = operation.area;
      out.push({ key: `area:${area}`, head: areaWords(area) });
    }
    out.push({ key: operation.id, operation });
  }
  return out;
}

export default function EverythingScreen() {
  const styles = useStyles(makeStyles);
  const wide = useWide();
  const { data, error, loading, reload } = useRead(loadCatalog);
  const [search, setSearch] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  const [chosen, setChosen] = useState<Operation | null>(null);

  useEffect(() => {
    void (async () => setRecent(await recentOperations()))();
  }, [chosen]);

  const list = useMemo(() => items(data ?? [], search, recent), [data, search, recent]);

  const open = (operation: Operation) => {
    if (wide) setChosen(operation);
    else router.push(`/everything/${operation.id}` as Href);
  };

  return (
    <Screen fill>
      <ScreenHeader title="Everything" subtitle={data ? `${data.length} things arbora can do` : undefined} onBack={() => router.back()} />
      <View style={styles.body}>
        <View style={wide ? styles.side : styles.full}>
          <TextField accessibilityLabel="Search" placeholder="Search" value={search} onChangeText={setSearch} autoCapitalize="none" autoCorrect={false} />
          <ErrorBanner error={error} onRetry={() => void reload()} />
          {loading ? <LoadingState /> : null}
          <FlatList
            data={list}
            keyExtractor={(item) => item.key}
            initialNumToRender={16}
            windowSize={7}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) =>
              'head' in item ? (
                <SectionTitle flush>{item.head}</SectionTitle>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => open(item.operation)}
                  style={[styles.row, chosen?.id === item.operation.id && styles.chosen]}
                >
                  <Text style={styles.title} numberOfLines={2}>{item.operation.title}</Text>
                  <Text style={styles.id} numberOfLines={1}>{item.operation.id}</Text>
                </Pressable>
              )
            }
          />
        </View>
        {wide ? (
          <ScrollView style={styles.full} contentContainerStyle={styles.detail} keyboardShouldPersistTaps="handled">
            {chosen ? <OperationRunner key={chosen.id} operation={chosen} /> : <Hint>Choose an operation.</Hint>}
          </ScrollView>
        ) : null}
      </View>
    </Screen>
  );
}

function makeStyles(t: Theme) {
  const c = t.color;
  return {
    body: { flex: 1, flexDirection: 'row' as const, gap: t.space[3], paddingHorizontal: t.space[3], paddingTop: t.space[3] },
    side: { width: 340, gap: t.space[2] },
    full: { flex: 1, gap: t.space[2] },
    detail: { gap: t.space[3], paddingBottom: t.space[8] * 2 },
    row: { minHeight: t.target.comfortable, paddingVertical: t.space[2], paddingHorizontal: t.space[2], borderRadius: t.radius.control },
    chosen: { backgroundColor: c.muted },
    title: { ...t.type('ui'), color: c.foreground },
    id: { ...t.type('meta'), color: c.mutedForeground },
  };
}
