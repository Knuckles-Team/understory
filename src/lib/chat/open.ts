/** Which conversation is open on this phone. Everything else of it is arbora's. */
import AsyncStorage from '@react-native-async-storage/async-storage';

export const OPEN_CHAT_KEY = 'understory.chat.open.v1';

type Listener = (chatId: string | null) => void;
const listeners = new Set<Listener>();

export async function readOpenChat(): Promise<string | null> {
  return (await AsyncStorage.getItem(OPEN_CHAT_KEY)) || null;
}

/** Open a conversation, or a new one with null, and tell the Chat tab. */
export async function openChat(chatId: string | null): Promise<void> {
  if (chatId) await AsyncStorage.setItem(OPEN_CHAT_KEY, chatId);
  else await AsyncStorage.removeItem(OPEN_CHAT_KEY);
  for (const tell of listeners) tell(chatId);
}

export function onOpenChat(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
