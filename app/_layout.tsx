import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import {
  EBGaramond_400Regular,
  EBGaramond_600SemiBold,
} from '@expo-google-fonts/eb-garamond';
import {
  PlayfairDisplay_700Bold,
  PlayfairDisplay_700Bold_Italic,
  PlayfairDisplay_900Black,
} from '@expo-google-fonts/playfair-display';
import { SpecialElite_400Regular } from '@expo-google-fonts/special-elite';
import { UnifrakturMaguntia_400Regular } from '@expo-google-fonts/unifrakturmaguntia';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as Updates from 'expo-updates';
import { useEffect, useRef } from 'react';
import { Alert, Platform } from 'react-native';
import 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { GamesProvider, useGames } from '@/contexts/games-context';
import { AuthProvider, useAuth } from '@/contexts/auth-context';
import { useColorScheme } from '@/hooks/use-color-scheme';

void SplashScreen.preventAutoHideAsync();

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  return (
    <AuthProvider>
      <GamesProvider><RootNavigator /></GamesProvider>
    </AuthProvider>
  );
}

function RootNavigator() {
  const { canPlay } = useGames();
  const colorScheme = useColorScheme();
  const { authLoading } = useAuth();
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    void import('expo-notifications').then(notifications => {
      if (!active) return;
      notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });
    }).catch(error => console.warn('Notification setup failed', error));
    return () => { active = false; };
  }, []);
  const hasCheckedForUpdate = useRef(false);
  const [fontsLoaded] = useFonts({
    EBGaramond_400Regular,
    EBGaramond_600SemiBold,
    PlayfairDisplay_700Bold,
    PlayfairDisplay_700Bold_Italic,
    PlayfairDisplay_900Black,
    UnifrakturMaguntia_400Regular,
    SpecialElite_400Regular,
  });

  useEffect(() => {
    if (fontsLoaded && !authLoading) {
      void SplashScreen.hideAsync();
    }
  }, [authLoading, fontsLoaded]);

  useEffect(() => {
    if (!fontsLoaded || authLoading || hasCheckedForUpdate.current) {
      return;
    }

    hasCheckedForUpdate.current = true;

    const checkForOtaUpdate = async () => {
      if (!Updates.isEnabled) {
        return;
      }

      try {
        const update = await Updates.checkForUpdateAsync();
        if (!update.isAvailable) {
          return;
        }

        await Updates.fetchUpdateAsync();

        Alert.alert('Update available', 'A new update has been downloaded.', [
          { text: 'Later', style: 'cancel' },
          {
            text: 'Restart now',
            onPress: () => {
              void Updates.reloadAsync();
            },
          },
        ]);
      } catch (error) {
        console.log('[OTA] Update check failed', error);
      }
    };

    void checkForOtaUpdate();
  }, [authLoading, fontsLoaded]);

  if (!fontsLoaded || authLoading) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <Stack screenOptions={{ orientation: 'portrait' }}>
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Protected guard={canPlay}>
            <Stack.Screen name="game" options={{
              headerShown: false, orientation: 'landscape', gestureEnabled: false,
              navigationBarHidden: true, animation: 'fade',
            }} />
          </Stack.Protected>
          <Stack.Screen
            name="news/[slug]"
            options={{
              title: 'News',
              headerStyle:{backgroundColor:'#f3ead6'},
              headerTintColor:'#102a43',
              headerShadowVisible:false,
              headerBackTitle: 'News',
            }}
          />
          <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
        </Stack>
        <StatusBar style="auto" />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
