import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, FlatList, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { getChat, type ChatHistory, type ChatTurn } from '@/src/lib/arbora/chats';
import { say } from '@/src/lib/arbora/ops';
import { onOpenChat, openChat, readOpenChat } from '@/src/lib/chat/open';
import { doorWords, stateWords, waitsForPerson } from '@/src/lib/words';
import { Button, ErrorBanner, Icon, IconButton, LoadingState, Screen, ScreenHeader, SettingsButton, TextField } from '@/src/components/ui';
import { attachmentPart, pickAttachment, type Attachment } from '@/src/lib/arbora/attach';
import { Appear, Working } from '@/src/components/motion';
import { ConversationList } from '@/src/components/conversation-list';
import { PushToTalk } from '@/src/components/push-to-talk';
import { RichText } from '@/src/components/rich-text';
import { useStyles, useTheme, type Theme } from '@/src/theme';

const READ_EVERY_MS = 4_000;
const STARTERS = [
  { text: 'What needs me today?', icon: 'sun', hue: 'mangoInk' },
  { text: 'What did my agents do since yesterday?', icon: 'activity', hue: 'dragonInk' },
  { text: 'Plan my week with me', icon: 'calendar', hue: 'passionInk' },
] as const;

/** What the person just said, until the conversation that arbora keeps holds it. */
interface Said {
  text: string;
  taskId: string | null;
}

const missing = (error: unknown) => (error as { code?: string }).code === 'NOT_FOUND';

/** One conversation that the person holds at every door (UNDERSTORY-SURFACES-R006). */
function useConversation() {
  const [chatId, setChatId] = useState<string | null>(null);
  const [chat, setChat] = useState<ChatHistory | null>(null);
  const [said, setSaid] = useState<Said | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loaded, setLoaded] = useState(false);
  const current = useRef<string | null>(null);

  const read = useCallback(async (id: string) => {
    try {
      const next = await getChat(id);
      // The person may have opened another conversation meanwhile.
      if (current.current !== id) return;
      setChat(next);
      setSaid((last) => (last && next.messages.some((turn) => turn.task_id === last.taskId) ? null : last));
      setError(null);
    } catch (err) {
      if (current.current !== id) return;
      // It was taken out of the list at another door.
      if (missing(err)) await openChat(null);
      else setError(err);
    }
  }, []);

  const show = useCallback(
    async (id: string | null) => {
      if (current.current !== id) {
        setChat(null);
        setSaid(null);
      }
      current.current = id;
      setChatId(id);
      setError(null);
      if (id) await read(id);
      setLoaded(true);
    },
    [read],
  );

  useEffect(() => {
    const off = onOpenChat((id) => void show(id));
    void (async () => show(await readOpenChat()))();
    return off;
  }, [show]);

  const works = Boolean(said?.taskId) || Boolean(chat?.open);
  useEffect(() => {
    if (!chatId || !works) return;
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void read(chatId);
    }, READ_EVERY_MS);
    return () => clearInterval(timer);
  }, [chatId, works, read]);

  useEffect(() => {
    // Another door may have gone on with it while the app was away.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && current.current) void read(current.current);
    });
    return () => sub.remove();
  }, [read]);

  /** Send the words. Refused words come back to the person. */
  const send = useCallback(
    async (text: string, file?: Attachment | null): Promise<boolean> => {
      setSaid({ text, taskId: null });
      setError(null);
      try {
        const begun = file
          ? await say(text, current.current, [await attachmentPart(file)])
          : await say(text, current.current);
        setSaid({ text, taskId: begun.taskId });
        current.current = begun.chatId;
        setChatId(begun.chatId);
        await openChat(begun.chatId);
        return true;
      } catch (err) {
        setSaid(null);
        setError(err);
        return false;
      }
    },
    [],
  );

  return { chat, said, error, loaded, send, read: () => (chatId ? read(chatId) : undefined) };
}

function Question({ text }: { text: string }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.question}>
      <Text style={styles.questionText} selectable>
        {text}
      </Text>
    </View>
  );
}

function Waiting({ state }: { state: string }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.waiting} accessible accessibilityLabel={`The agent ${stateWords(state)}`} accessibilityLiveRegion="polite">
      <Working />
      <Text style={styles.quiet}>{stateWords(state) === 'begins' ? 'Begins…' : 'Works on it…'}</Text>
    </View>
  );
}

/** What came of a question: the answer, a wait for the person, or why there is none. */
function Answer({ turn }: { turn: ChatTurn }) {
  const styles = useStyles(makeStyles);
  const theme = useTheme();
  if (turn.answer) return <RichText text={turn.answer} />;
  if (turn.state === 'pending_approval') {
    return (
      <View style={styles.notice}>
        <Text style={styles.noticeText}>The agent waits for a yes before it goes on.</Text>
        <Button label="Look at it" icon="shield" onPress={() => router.navigate('/approvals')} />
      </View>
    );
  }
  if (turn.state === 'failed') {
    return (
      <View style={styles.failed}>
        <Icon name="alert-triangle" size={16} color={theme.color.destructive} />
        <Text style={styles.failedText}>{turn.message ?? 'The agent ended without an answer.'}</Text>
      </View>
    );
  }
  if (waitsForPerson(turn.state) || turn.state === 'done') {
    return <Text style={styles.quiet}>{turn.message ?? `The run is over: ${stateWords(turn.state)}.`}</Text>;
  }
  return <Waiting state={turn.state} />;
}

function Turn({ turn }: { turn: ChatTurn }) {
  const styles = useStyles(makeStyles);
  return (
    <Appear>
      <View style={styles.turn}>
        <Question text={turn.asked} />
        <Pressable
          onLongPress={() => router.push(`/task/${turn.task_id}`)}
          accessibilityHint="Hold to see the run"
          style={styles.answer}
        >
          <Answer turn={turn} />
        </Pressable>
      </View>
    </Appear>
  );
}

function Beginning({ onPick }: { onPick: (text: string) => void }) {
  const styles = useStyles(makeStyles);
  const theme = useTheme();
  return (
    <View style={styles.beginning}>
      <Text style={styles.greeting} accessibilityRole="header">
        What can I do for you?
      </Text>
      <Text style={styles.quiet}>What you begin here goes on in the browser, the terminal and on the desktop.</Text>
      {STARTERS.map((starter) => (
        <Pressable
          key={starter.text}
          onPress={() => onPick(starter.text)}
          accessibilityRole="button"
          style={({ pressed }) => [styles.starter, pressed && styles.starterPressed]}
        >
          <Icon name={starter.icon} size={20} color={theme.color[starter.hue]} />
          <Text style={styles.starterText}>{starter.text}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Composer({ busy, onSend }: { busy: boolean; onSend: (text: string, file?: Attachment | null) => Promise<boolean> }) {
  const styles = useStyles(makeStyles);
  const theme = useTheme();
  const [input, setInput] = useState('');
  const [file, setFile] = useState<Attachment | null>(null);
  const text = input.trim();
  const attach = async () => {
    // A picker that is closed or refuses leaves the message as it was.
    setFile(await pickAttachment().catch(() => null));
  };
  const off = busy || text.length === 0;
  const send = async () => {
    if (off) return;
    setInput('');
    setFile(null);
    if (!(await onSend(text, file))) {
      setInput((typed) => typed || text);
      setFile(file);
    }
  };
  const speak = async (words: string) => {
    await onSend(words);
  };
  return (
    <View style={styles.composer}>
      {file ? <Button label={`Remove ${file.name}`} icon="x" variant="neutral" onPress={() => setFile(null)} /> : null}
      <View style={styles.composerRow}>
        <IconButton icon="paperclip" label="Attach a photo or file" onPress={() => void attach()} />
        <TextField
          style={styles.input}
          placeholder="Message"
          accessibilityLabel="Message"
          value={input}
          onChangeText={setInput}
          multiline
          maxLength={4000}
        />
        <Pressable
          onPress={() => void send()}
          disabled={off}
          accessibilityRole="button"
          accessibilityLabel="Send"
          accessibilityState={{ disabled: off, busy }}
          style={({ pressed }) => [styles.send, off && styles.sendOff, pressed && styles.sendPressed]}
        >
          <Icon name="arrow-up" size={20} color={off ? theme.color.mutedForeground : theme.color.primaryForeground} />
        </Pressable>
      </View>
      <PushToTalk onWords={speak} disabled={busy} />
    </View>
  );
}

const doorsOf = (chat: ChatHistory | null) => {
  const doors = [...new Set((chat?.doors ?? []).map(doorWords))].filter((door) => door !== 'phone');
  if (doors.length === 0) return undefined;
  const last = doors.pop();
  return doors.length > 0 ? `Also in ${doors.join(', ')} and ${last}` : `Also in ${last}`;
};

export default function ChatScreen() {
  const { chat, said, error, loaded, send, read } = useConversation();
  const styles = useStyles(makeStyles);
  const theme = useTheme();
  const beside = useWindowDimensions().width >= theme.layout.wide;
  const turns = [...(chat?.messages ?? [])].reverse();
  const empty = turns.length === 0 && !said;

  return (
    <Screen fill>
      <ScreenHeader
        title={chat?.title || 'New chat'}
        subtitle={doorsOf(chat)}
        right={
          <>
            {beside ? null : <IconButton icon="list" label="Conversations" onPress={() => router.push('/chats')} />}
            <IconButton icon="edit" label="New conversation" onPress={() => void openChat(null)} />
            <SettingsButton />
          </>
        }
      />
      <View style={styles.panes}>
        {beside ? (
          <View style={styles.side}>
            <ConversationList />
          </View>
        ) : null}
        <View style={styles.flex}>
          {empty ? (
            <View style={styles.flex}>{loaded ? error ? null : <Beginning onPick={(text) => void send(text)} /> : <LoadingState />}</View>
          ) : (
            <FlatList
              data={turns}
              keyExtractor={(turn) => turn.task_id}
              inverted
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.list}
              renderItem={({ item }) => <Turn turn={item} />}
              ListHeaderComponent={
                said ? (
                  <View style={styles.turn}>
                    <Question text={said.text} />
                    <Waiting state={said.taskId ? 'active' : 'queued'} />
                  </View>
                ) : undefined
              }
              ListFooterComponent={chat && chat.left_out > 0 ? <Text style={styles.earlier}>{`${chat.left_out} earlier messages are not shown.`}</Text> : undefined}
            />
          )}
          <ErrorBanner error={error} onRetry={chat ? () => void read() : undefined} />
          <Composer busy={said !== null} onSend={send} />
        </View>
      </View>
    </Screen>
  );
}

function makeStyles(t: Theme) {
  const c = t.color;
  const round = t.target.comfortable / 2;
  return {
    flex: { flex: 1 },
    panes: { flex: 1, flexDirection: 'row' as const },
    side: { width: '36%' as const, borderRightWidth: 1, borderRightColor: c.border },
    list: { paddingHorizontal: t.space[4], paddingVertical: t.space[4] },
    turn: { gap: t.space[3], paddingBottom: t.space[6] },
    question: {
      alignSelf: 'flex-end' as const,
      maxWidth: '86%' as const,
      backgroundColor: c.accent,
      borderRadius: t.radius.surface,
      paddingHorizontal: t.space[4],
      paddingVertical: t.space[3],
    },
    questionText: { ...t.type('body'), color: c.accentForeground },
    answer: { gap: t.space[2] },
    waiting: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: t.space[2] },
    quiet: { ...t.type('ui'), color: c.mutedForeground },
    notice: { backgroundColor: c.statusWarningSurface, borderRadius: t.radius.surface, padding: t.space[4], gap: t.space[3], alignItems: 'flex-start' as const },
    noticeText: { ...t.type('body'), color: c.foreground },
    failed: { flexDirection: 'row' as const, gap: t.space[2], alignItems: 'center' as const },
    failedText: { ...t.type('body'), color: c.foreground, flex: 1 },
    earlier: { ...t.type('meta'), color: c.mutedForeground, textAlign: 'center' as const, paddingBottom: t.space[4] },
    beginning: { flex: 1, justifyContent: 'flex-end' as const, padding: t.space[4], gap: t.space[3], backgroundImage: t.gradient.sky },
    greeting: { ...t.type('display', 'bold'), color: c.foreground },
    starter: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: t.space[3],
      minHeight: t.target.comfortable,
      paddingHorizontal: t.space[4],
      paddingVertical: t.space[3],
      borderRadius: t.radius.surface,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.card,
    },
    starterPressed: { backgroundColor: c.accent },
    starterText: { ...t.type('body'), color: c.cardForeground, flex: 1 },
    composer: { gap: t.space[2], padding: t.space[3], borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.chrome },
    composerRow: { flexDirection: 'row' as const, alignItems: 'flex-end' as const, gap: t.space[2] },
    input: { flex: 1, maxHeight: 140, minHeight: t.target.comfortable, borderRadius: round, paddingHorizontal: t.space[4] },
    send: {
      width: t.target.comfortable,
      height: t.target.comfortable,
      borderRadius: round,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      backgroundImage: t.gradient.action,
    },
    sendOff: { backgroundImage: undefined, backgroundColor: c.muted },
    sendPressed: { opacity: 0.85 },
  };
}
