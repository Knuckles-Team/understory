import { useEffect, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Tabs } from 'expo-router';
import { cityBundled, readCityOffer, type Offer } from '@/src/lib/city/host';
import { Icon, LowerEdgeTaken, TabLabel, type IconName } from '@/src/components/ui';
import { useStyles, useTheme, type Theme } from '@/src/theme';

type Hue = 'glacier' | 'mango' | 'jungle' | 'dragon' | 'passion';

/** Every place has its own colour. */
const TABS: { name: string; title: string; icon: IconName; hue: Hue }[] = [
  { name: 'chat', title: 'Chat', icon: 'message-square', hue: 'glacier' },
  { name: 'approvals', title: 'Approvals', icon: 'shield', hue: 'mango' },
  { name: 'runs', title: 'Runs', icon: 'play-circle', hue: 'jungle' },
  { name: 'activity', title: 'Activity', icon: 'bell', hue: 'dragon' },
  { name: 'city', title: 'City', icon: 'map', hue: 'passion' },
];

export default function TabsLayout() {
  const theme = useTheme();
  const c = theme.color;
  const styles = useStyles(makeStyles);
  const { fontScale, width } = useWindowDimensions();
  // A tablet window has its navigation at the side.
  const side = width >= theme.layout.wide;
  const insets = useSafeAreaInsets();
  // The city has its place when this arbora has one (UNDERSTORY-SURFACES-R008.3).
  const [city, setCity] = useState<Offer>(() => (cityBundled() ? 'unknown' : 'off'));
  useEffect(() => {
    void (async () => setCity(await readCityOffer()))();
  }, []);
  // The bar grows with the system text size so labels are never clipped.
  const barHeight = Math.round(theme.space[2] * 2 + 28 + theme.leading.meta * fontScale) + insets.bottom;
  return (
    <LowerEdgeTaken value={!side}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: c.foreground,
          tabBarInactiveTintColor: c.mutedForeground,
          tabBarPosition: side ? 'left' : 'bottom',
          tabBarVariant: side ? 'material' : 'uikit',
          tabBarLabelPosition: 'below-icon',
          tabBarStyle: side
            ? { backgroundColor: c.chrome, borderRightColor: c.border, paddingTop: insets.top }
            : { backgroundColor: c.chrome, borderTopColor: c.border, height: barHeight, paddingTop: theme.space[1] },
        }}
      >
        {TABS.map((tab) => (
          <Tabs.Screen
            key={tab.name}
            name={tab.name}
            options={{
              title: tab.title,
              ...(tab.name === 'city' && city === 'off' ? { href: null } : {}),
              // The label shrinks to fit at large text instead of truncating.
              tabBarLabel: ({ focused }) => <TabLabel title={tab.title} focused={focused} />,
              tabBarIcon: ({ focused }) => (
                <View style={[styles.indicator, focused && { backgroundColor: c[`${tab.hue}Soft`] }]}>
                  <Icon name={tab.icon} size={20} color={focused ? c[`${tab.hue}Ink`] : c.mutedForeground} />
                </View>
              ),
            }}
          />
        ))}
      </Tabs>
    </LowerEdgeTaken>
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
