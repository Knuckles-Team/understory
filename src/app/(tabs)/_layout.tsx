import { Text } from 'react-native';
import { Tabs } from 'expo-router';
import { colors } from '@/src/theme';

function TabGlyph({ glyph, focused }: { glyph: string; focused: boolean }) {
  return <Text style={{ fontSize: 19, opacity: focused ? 1 : 0.45 }}>{glyph}</Text>;
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textDim,
        tabBarStyle: {
          backgroundColor: colors.bgAlt,
          borderTopColor: colors.cardBorder,
        },
      }}
    >
      <Tabs.Screen
        name="runs"
        options={{
          title: 'Runs',
          tabBarIcon: ({ focused }) => <TabGlyph glyph="🛰️" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="approvals"
        options={{
          title: 'Approvals',
          tabBarIcon: ({ focused }) => <TabGlyph glyph="🛡️" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: 'Chat',
          tabBarIcon: ({ focused }) => <TabGlyph glyph="💬" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="activity"
        options={{
          title: 'Activity',
          tabBarIcon: ({ focused }) => <TabGlyph glyph="🔔" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="city"
        options={{
          title: 'City',
          tabBarIcon: ({ focused }) => <TabGlyph glyph="🏙️" focused={focused} />,
        }}
      />
    </Tabs>
  );
}
