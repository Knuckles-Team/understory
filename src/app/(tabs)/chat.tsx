import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import {
  agentMessage,
  extractOutput,
  extractTaskId,
  getTask,
  runAgent,
} from '@/src/lib/arbora/ops';
import { isTerminalStatus } from '@/src/lib/config';
import { relTime } from '@/src/lib/format';
import { Button, EmptyState, ErrorBanner, MonoText, ScreenHeader, StatusPill } from '@/src/components/ui';
import { colors } from '@/src/theme';

const THREAD_KEY = 'understory.chat.v1';

interface ChatMessage {
  id: string;
  role: 'user' | 'agent';
  text: string;
  ts: number;
  taskId?: string;
  pending?: boolean;
  status?: string;
  error?: string;
}

function taskStatusOf(value: unknown): string {
  const record = value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
  const inner =
    record && typeof record['value'] === 'object'
      ? (record['value'] as Record<string, unknown>)
      : record;
  if (!inner || typeof inner !== 'object') return 'unknown';
  for (const key of ['status', 'state', 'task_status']) {
    if (typeof inner[key] === 'string') return inner[key] as string;
  }
  return 'unknown';
}

export default function ChatScreen() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [loaded, setLoaded] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const raw = await AsyncStorage.getItem(THREAD_KEY);
        if (raw) setMessages(JSON.parse(raw) as ChatMessage[]);
      } catch {
        // start fresh on parse failure
      }
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    void AsyncStorage.setItem(THREAD_KEY, JSON.stringify(messages)).catch(() => {});
  }, [messages, loaded]);

  // Poll pending agent messages until the engine reports a terminal status.
  useEffect(() => {
    const hasPending = messages.some((m) => m.pending && m.taskId);
    if (!hasPending) {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
      return;
    }
    if (pollRef.current) return;
    pollRef.current = setInterval(() => {
      void (async () => {
        setMessages((current) => {
          const pending = current.filter((m) => m.pending && m.taskId);
          if (pending.length === 0) return current;
          void (async () => {
            for (const message of pending) {
              try {
                const value = await getTask(message.taskId as string);
                const status = taskStatusOf(value);
                setMessages((latest) =>
                  latest.map((m) => {
                    if (m.id !== message.id) return m;
                    if (isTerminalStatus(status)) {
                      const output = extractOutput(value);
                      return {
                        ...m,
                        pending: false,
                        status,
                        text:
                          output && output !== '{}'
                            ? output
                            : `Task ${m.taskId} reached status "${status}".`,
                      };
                    }
                    return { ...m, status };
                  }),
                );
              } catch (err) {
                setMessages((latest) =>
                  latest.map((m) =>
                    m.id === message.id
                      ? { ...m, pending: false, error: (err as Error).message }
                      : m,
                  ),
                );
              }
            }
          })();
          return current;
        });
      })();
    }, 4_000);
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [messages]);

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || sending) return;
    setSending(true);
    setError(null);
    const userMessage: ChatMessage = {
      id: Crypto.randomUUID(),
      role: 'user',
      text,
      ts: Date.now(),
    };
    setMessages((current) => [...current, userMessage]);
    setInput('');
    try {
      const response = await runAgent(agentMessage(text));
      let taskId = extractTaskId(response);
      if (!taskId) {
        const value = (response as Record<string, unknown>)?.['value'];
        if (value) taskId = extractTaskId(value);
      }
      setMessages((current) => [
        ...current,
        {
          id: Crypto.randomUUID(),
          role: 'agent',
          text: 'Thinking…',
          ts: Date.now(),
          taskId: taskId || undefined,
          pending: true,
          status: taskId ? 'submitted' : 'unknown',
          error: taskId ? undefined : 'The engine did not return a task id; showing the raw reply.',
        },
      ]);
      if (!taskId) {
        // No task id: surface the raw response inline immediately.
        setMessages((current) =>
          current.map((m, index) =>
            index === current.length - 1
              ? { ...m, pending: false, text: extractOutput(response) }
              : m,
          ),
        );
      }
    } catch (err) {
      setError(err);
      setMessages((current) => current.filter((m) => m.id !== userMessage.id));
    } finally {
      setSending(false);
    }
  }, [input, sending]);

  const newChat = useCallback(() => {
    Alert.alert('New chat', 'Start a fresh thread? The current conversation is cleared from this device.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'New chat',
        style: 'destructive',
        onPress: () => {
          setMessages([]);
          void AsyncStorage.removeItem(THREAD_KEY).catch(() => {});
        },
      },
    ]);
  }, []);

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Chat"
        subtitle="agents.run · unary task snapshots"
        right={
          <Pressable onPress={newChat} hitSlop={8}>
            <Text style={styles.newBtn}>New</Text>
          </Pressable>
        }
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <FlatList
          data={[...messages].reverse()}
          keyExtractor={(item) => item.id}
          inverted
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            loaded ? (
              <EmptyState
                title="Talk to the ecosystem"
                hint="Your prompt goes through agents.run at the Arbora door. Replies arrive as task snapshots polled until the run settles."
              />
            ) : (
              undefined
            )
          }
          renderItem={({ item }) => (
            <View style={[styles.bubbleRow, item.role === 'user' ? styles.userRow : styles.agentRow]}>
              <View style={[styles.bubble, item.role === 'user' ? styles.userBubble : styles.agentBubble]}>
                <Text style={styles.bubbleText} selectable>
                  {item.text}
                </Text>
                {item.pending ? (
                  <View style={styles.bubbleMeta}>
                    <StatusPill status={item.status || 'running'} compact />
                    {item.taskId ? <MonoText style={styles.bubbleTask}>{item.taskId.slice(0, 10)}…</MonoText> : null}
                  </View>
                ) : item.error ? (
                  <Text style={styles.bubbleError}>{item.error}</Text>
                ) : item.status ? (
                  <View style={styles.bubbleMeta}>
                    <StatusPill status={item.status} compact />
                  </View>
                ) : null}
                <Text style={styles.bubbleTime}>{relTime(item.ts)}</Text>
              </View>
            </View>
          )}
        />
        <ErrorBanner error={error} onRetry={() => void send()} />
        <View style={styles.inputBar}>
          <TextInput
            style={styles.input}
            placeholder="Message the ecosystem…"
            placeholderTextColor={colors.textDim}
            value={input}
            onChangeText={setInput}
            multiline
            maxLength={4000}
          />
          <Button label="Send" onPress={() => void send()} disabled={input.trim().length === 0} busy={sending} />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  newBtn: { color: colors.accent, fontSize: 14, fontWeight: '700' },
  listContent: { paddingHorizontal: 12, paddingVertical: 12 },
  bubbleRow: { marginVertical: 4 },
  userRow: { alignItems: 'flex-end' },
  agentRow: { alignItems: 'flex-start' },
  bubble: { maxWidth: '86%', borderRadius: 16, padding: 12 },
  userBubble: { backgroundColor: 'rgba(4,189,136,0.14)', borderBottomRightRadius: 4 },
  agentBubble: { backgroundColor: colors.cardStrong, borderBottomLeftRadius: 4 },
  bubbleText: { color: colors.text, fontSize: 14, lineHeight: 20 },
  bubbleMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  bubbleTask: { fontSize: 10 },
  bubbleError: { color: colors.red, fontSize: 11, marginTop: 6 },
  bubbleTime: { color: colors.textDim, fontSize: 10, marginTop: 6 },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    padding: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.cardBorder,
    backgroundColor: colors.bgAlt,
  },
  input: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
    maxHeight: 110,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    textAlignVertical: 'top',
  },
});
