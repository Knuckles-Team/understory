import { router } from 'expo-router';
import { ConversationList } from '@/src/components/conversation-list';
import { IconButton, Screen, ScreenHeader } from '@/src/components/ui';
import { openChat } from '@/src/lib/chat/open';

export default function ChatsScreen() {
  const begin = async () => {
    await openChat(null);
    router.back();
  };
  return (
    <Screen>
      <ScreenHeader
        title="Conversations"
        subtitle="From every door"
        onBack={() => router.back()}
        right={<IconButton icon="edit" label="New conversation" onPress={() => void begin()} />}
      />
      <ConversationList onOpened={() => router.back()} />
    </Screen>
  );
}
