/**
 * The person's conversations at every door (UNDERSTORY-SURFACES-R006.1).
 * Arbora keeps the one list; the phone keeps only which one is open.
 */
import * as Crypto from 'expo-crypto';
import { invoke, invokeConfirmed } from './call';
import { ArboraError } from './client';

export interface ChatRow {
  id: string;
  title: string;
  updated_at: string;
  turns: number;
  open: boolean;
  doors: string[];
}

export interface ChatTurn {
  task_id: string;
  asked: string;
  asked_at: string;
  agent: string | null;
  state: string;
  answer: string;
  message: string | null;
}

export interface ChatHistory extends ChatRow {
  messages: ChatTurn[];
  left_out: number;
}

const PAGE = 100;

function part<T>(answer: { value?: Record<string, unknown> } | null, name: string): T {
  const found = answer?.value?.[name];
  if (found === undefined || found === null) {
    throw new ArboraError('ANSWER_UNREADABLE', 0, true, {}, 'The answer of Arbora could not be read.');
  }
  return found as T;
}

/** The newest conversations, whichever door they were held at. */
export async function listChats(): Promise<ChatRow[]> {
  return part<ChatRow[]>(await invoke('chats.list', { limit: PAGE }), 'chats');
}

export async function getChat(chatId: string): Promise<ChatHistory> {
  return part<ChatHistory>(await invoke('chats.get', { chat_id: chatId, limit: PAGE }), 'chat');
}

/** Give a conversation the name that the person typed. */
export async function renameChat(chatId: string, title: string): Promise<void> {
  await invokeConfirmed('chats.update', { chat_id: chatId, title }, Crypto.randomUUID());
}

/** Take a conversation out of the list of every door. The screen asked before. */
export async function deleteChat(chatId: string): Promise<void> {
  await invokeConfirmed('chats.delete', { chat_id: chatId }, Crypto.randomUUID());
}
