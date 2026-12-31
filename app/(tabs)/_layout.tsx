import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Tabs } from 'expo-router';

import { useGames } from '@/contexts/games-context';
import { HapticTab } from '@/components/haptic-tab';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { emitTabRefresh } from '@/lib/tab-refresh';

export default function TabLayout() {
  const { visible } = useGames();
  const colorScheme = useColorScheme();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors[colorScheme ?? 'light'].tint,
        headerShown: false,
        tabBarButton: HapticTab,
      }}>
      <Tabs.Screen
        name="index"
        listeners={{
          tabPress: () => emitTabRefresh('index'),
        }}
        options={{
          title: 'Home',
          tabBarIcon: ({ color }) => <IconSymbol size={28} name="house.fill" color={color} />,
        }}
      />
      <Tabs.Screen
        name="explore"
        listeners={{
          tabPress: () => emitTabRefresh('explore'),
        }}
        options={{
          title: 'Activities',
          tabBarIcon: ({ color }) => <IconSymbol size={28} name="book.fill" color={color} />,
        }}
      />
      <Tabs.Protected guard={visible}>
        <Tabs.Screen name="games" options={{
          title: 'Games',
          tabBarIcon: ({ color }) => <Ionicons size={27} name="compass-outline" color={color} />,
        }} />
      </Tabs.Protected>
      <Tabs.Screen
        name="news"
        listeners={{
          tabPress: () => emitTabRefresh('news'),
        }}
        options={{
          title: 'News',
          tabBarIcon: ({ color }) => <IconSymbol size={28} name="newspaper.fill" color={color} />,
        }}
      />
      <Tabs.Screen
        name="help"
        options={{
          title: 'Help',
          tabBarIcon: ({ color }) => <Ionicons size={27} name="help-circle-outline" color={color} />,
        }}
      />
      <Tabs.Screen
        name="account"
        listeners={{
          tabPress: () => emitTabRefresh('account'),
        }}
        options={{
          title: visible ? 'Account' : 'My Account',
          tabBarIcon: ({ color }) => <IconSymbol size={28} name="person.crop.circle.fill" color={color} />,
        }}
      />
      <Tabs.Screen
        name="rnps"
        options={{
          title: 'Week 1',
          href: null,
        }}
      />
    </Tabs>
  );
}
