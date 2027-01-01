import { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { deleteChat, listChats, renameChat, type ChatRow } from '@/src/lib/arbora/chats';
import { onOpenChat, openChat, readOpenChat } from '@/src/lib/chat/open';
import { relTime } from '@/src/lib/format';
import { doorWords } from '@/src/lib/words';
import { Button, EmptyState, ErrorBanner, IconButton, LoadingState, Row, TextField } from '@/src/components/ui';
import { Working } from '@/src/components/motion';
import { useStyles, useTheme, type Theme } from '@/src/theme';

const about = (chat: ChatRow) => {
  const doors = [...new Set(chat.doors.map(doorWords))].join(', ');
  return [relTime(Date.parse(chat.updated_at)), chat.turns === 1 ? '1 message' : `${chat.turns} messages`, doors].filter(Boolean).join(' · ');
};

function Naming({ chat, onDone, onRefused }: { chat: ChatRow; onDone: () => void; onRefused: (error: unknown) => void }) {
  const styles = useStyles(makeStyles);
  const [title, setTitle] = useState(chat.title);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await renameChat(chat.id, title.trim());
      onDone();
    } catch (err) {
      onRefused(err);
    } finally {
      setBusy(false);
    }
  };
  const remove = () =>
    Alert.alert('Remove this conversation?', 'It leaves the list at every door, not only on this phone.', [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          void deleteChat(chat.id).then(async () => {
            if ((await readOpenChat()) === chat.id) await openChat(null);
            onDone();
          }, onRefused);
        },
      },
    ]);
  return (
    <View style={styles.naming}>
      <TextField accessibilityLabel="Name of the conversation" value={title} onChangeText={setTitle} maxLength={512} />
      <Row>
        <Button label="Save" onPress={() => void save()} disabled={title.trim().length === 0} busy={busy} />
        <Button label="Remove" variant="destructive" icon="trash-2" onPress={remove} disabled={busy} />
      </Row>
    </View>
  );
}

/**
 * The conversations of the person from every door (UNDERSTORY-SURFACES-R006.1).
 * On a phone it is a page; on a wide window it stands beside the conversation.
 */
export function ConversationList({ onOpened }: { onOpened?: () => void }) {
  const [chats, setChats] = useState<ChatRow[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [naming, setNaming] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const styles = useStyles(makeStyles);
  const theme = useTheme();

  const load = useCallback(async () => {
    try {
      setChats(await listChats());
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      setRefreshing(false);
    }
  }, []);
  const [openId, setOpenId] = useState<string | null>(null);
  useEffect(() => {
    // A conversation that begins beside the list joins it.
    const off = onOpenChat((id) => {
      setOpenId(id);
      void load();
    });
    void (async () => {
      setOpenId(await readOpenChat());
      await load();
    })();
    return off;
  }, [load]);

  const open = async (id: string) => {
    await openChat(id);
    onOpened?.();
  };

  return (
      <FlatList
        data={chats ?? []}
        keyExtractor={(chat) => chat.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={error ? <ErrorBanner error={error} onRetry={() => void load()} /> : undefined}
        ListEmptyComponent={
          error ? undefined : chats ? (
            <EmptyState title="No conversations yet." hint="What you say here, in the browser, the terminal or on the desktop is listed here." />
          ) : (
            <LoadingState label="Loading conversations…" />
          )
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load();
            }}
            tintColor={theme.color.primary}
            colors={[theme.color.primary]}
            progressBackgroundColor={theme.color.card}
          />
        }
        renderItem={({ item }) => (
          <View style={[styles.row, item.id === openId && styles.rowOpen]}>
            <View style={styles.rowTop}>
              <Pressable onPress={() => void open(item.id)} accessibilityRole="button" accessibilityState={{ selected: item.id === openId }} style={styles.rowMain}>
                <Text style={styles.title} numberOfLines={2}>
                  {item.title}
                </Text>
                <Text style={styles.about}>{about(item)}</Text>
              </Pressable>
              {item.open ? <Working /> : null}
              <IconButton icon="more-horizontal" label={`Change ${item.title}`} onPress={() => setNaming(naming === item.id ? null : item.id)} />
            </View>
            {naming === item.id ? (
              <Naming
                chat={item}
                onRefused={setError}
                onDone={() => {
                  setNaming(null);
                  void load();
                }}
              />
            ) : null}
          </View>
        )}
      />
  );
}

function makeStyles(t: Theme) {
  return {
    list: { paddingBottom: t.space[8] },
    row: { borderBottomWidth: 1, borderBottomColor: t.color.border, paddingHorizontal: t.space[4], paddingVertical: t.space[2], gap: t.space[2] },
    rowOpen: { backgroundColor: t.color.accent },
    rowTop: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: t.space[2] },
    rowMain: { flex: 1, minHeight: t.target.comfortable, justifyContent: 'center' as const, gap: t.space[1] },
    title: { ...t.type('body', 'medium'), color: t.color.foreground },
    about: { ...t.type('meta'), color: t.color.mutedForeground },
    naming: { gap: t.space[2], paddingBottom: t.space[2] },
  };
}
