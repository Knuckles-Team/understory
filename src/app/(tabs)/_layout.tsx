import { View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Tabs } from 'expo-router';
import { Icon, TabLabel, type IconName } from '@/src/components/ui';
import { useStyles, useTheme, type Theme } from '@/src/theme';

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'runs', title: 'Runs', icon: 'play-circle' },
  { name: 'approvals', title: 'Approvals', icon: 'shield' },
  { name: 'chat', title: 'Chat', icon: 'message-square' },
  { name: 'activity', title: 'Activity', icon: 'bell' },
  { name: 'city', title: 'City', icon: 'map' },
  { name: 'code', title: 'Code', icon: 'code' },
];

export default function TabsLayout() {
  const theme = useTheme();
  const c = theme.color;
  const styles = useStyles(makeStyles);
  const { fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // The bar grows with the system text size so labels are never clipped.
  const barHeight = Math.round(theme.space[2] * 2 + 28 + theme.leading.meta * fontScale) + insets.bottom;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.foreground,
        tabBarInactiveTintColor: c.mutedForeground,
        tabBarStyle: { backgroundColor: c.glassChrome, borderTopColor: c.border, height: barHeight, paddingTop: theme.space[1] },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            // The label shrinks to fit at large text instead of truncating.
            tabBarLabel: ({ focused }) => <TabLabel title={tab.title} focused={focused} />,
            tabBarIcon: ({ focused }) => (
              <View style={[styles.indicator, focused && { backgroundColor: c.accent }]}>
                <Icon name={tab.icon} size={20} color={focused ? c.foreground : c.mutedForeground} />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}

function makeStyles(t: Theme) {
  return {
    indicator: {
      minWidth: 56,
      height: 28,
      borderRadius: t.radius.chrome,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
  };
}
