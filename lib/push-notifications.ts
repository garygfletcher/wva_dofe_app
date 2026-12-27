import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { API_BASE_URL } from '@/lib/api';

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function registerForPushNotificationsAsync(): Promise<string | null> {
  const executionEnvironment =
    typeof Constants.executionEnvironment === 'string'
      ? Constants.executionEnvironment
      : null;

  // Expo Go (store client) cannot register Android remote push tokens on SDK 53+.
  if (executionEnvironment === 'storeClient') {
    return null;
  }

  const Notifications = await import('expo-notifications');

  if (!Device.isDevice) {
    alert('Must use physical device for Push Notifications');
    return null;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
    });
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();

  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    alert('Permission not granted');
    return null;
  }

  const projectId =
    Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId ?? null;

  if (!projectId) {
    throw new Error('Missing EAS projectId for push token registration');
  }

  const attempts = Platform.OS === 'android' ? 3 : 1;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const token = (
        await Notifications.getExpoPushTokenAsync({
          projectId,
        })
      ).data;

      console.log(token);
      return token;
    } catch (error) {
      if (attempt >= attempts) {
        throw error;
      }

      await sleep(1200);
    }
  }

  return null;
}

export async function getExpoTokenFromApi(authToken: string) {
  const normalizedToken = authToken.trim();
  const response = await fetch(`${API_BASE_URL}/expo-token`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${normalizedToken}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Unable to fetch expo token (${response.status})`);
  }

  const data = (await response.json()) as { expo_token?: string | null };
  return data.expo_token ?? null;
}

export async function setExpoTokenOnApi(input: {
  authToken: string;
  expoToken: string | null;
}) {
  const normalizedToken = input.authToken.trim();
  const response = await fetch(`${API_BASE_URL}/expo-token`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${normalizedToken}`,
    },
    body: JSON.stringify({
      expo_token: input.expoToken,
    }),
  });

  if (!response.ok) {
    throw new Error(`Unable to update expo token (${response.status})`);
  }

  return (await response.json()) as {
    message?: string;
    expo_token?: string | null;
  };
}
