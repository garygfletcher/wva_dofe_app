import {
  Alert,
  Image,
  Pressable,
  Text,
  TextInput,
  View,
  StyleSheet,
} from 'react-native';
import { useState } from 'react';
import * as Picker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Ionicons } from '@expo/vector-icons';
import type { BoatDraft } from '@/lib/fleet';

export function Button({
  title,
  onPress,
  disabled = false,
  light = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  light?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        light && { backgroundColor: '#e7eff4' },
        disabled && { opacity: 0.5 },
      ]}
    >
      <Text style={[styles.label, { textAlign: 'center' }]}>{title}</Text>
    </Pressable>
  );
}
export function Photo({
  value,
  change,
  busy,
}: {
  value: string;
  change: (uri: string) => void;
  busy: boolean;
}) {
  const [picking, setPicking] = useState(false);
  async function pick() {
    setPicking(true);
    try {
      const result = await Picker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: false,
      });
      if (result.canceled) return;
      const image = result.assets[0],
        context = ImageManipulator.manipulate(image.uri);
      if (Math.max(image.width, image.height) > 1920)
        context.resize(
          image.width > image.height ? { width: 1920 } : { height: 1920 },
        );
      const output = await context.renderAsync();
      change(
        (await output.saveAsync({ format: SaveFormat.JPEG, compress: 0.84 }))
          .uri,
      );
    } catch {
      Alert.alert(
        'Unable to open photo',
        'Choose another picture and try again.',
      );
    } finally {
      setPicking(false);
    }
  }
  return (
    <View style={{ gap: 10 }}>
      {!!value && (
        <Image
          source={{ uri: value }}
          style={{ width: '100%', height: 170, borderRadius: 10 }}
        />
      )}
      <Button
        light
        disabled={busy || picking}
        title={
          picking ? 'Preparing photo…' : value ? 'Change photo' : 'Choose photo'
        }
        onPress={() => void pick()}
      />
      {!!value && (
        <Pressable
          accessibilityRole="button"
          disabled={busy || picking}
          onPress={() => change('')}
        >
          <Text style={styles.link}>Remove photo</Text>
        </Pressable>
      )}
    </View>
  );
}
export default function BoatFields({
  boat,
  change,
  busy,
}: {
  boat: BoatDraft;
  change: (value: BoatDraft) => void;
  busy: boolean;
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Add your boat</Text>
      <Text style={styles.label}>Boat name</Text>
      <TextInput
        style={styles.input}
        accessibilityLabel="Boat name"
        editable={!busy}
        maxLength={255}
        value={boat.name}
        onChangeText={(name) => change({ ...boat, name })}
      />
      <Text style={styles.label}>Boat photo (optional)</Text>
      <Photo
        busy={busy}
        value={boat.photo}
        change={(photo) => change({ ...boat, photo })}
      />
      <Text style={styles.label}>Invite crew (optional)</Text>
      <Text style={styles.copy}>
        Each person gets an email link to join your boat. New members register
        directly as Crew.
      </Text>
      {boat.emails.map((email, i) => (
        <View key={i} style={styles.row}>
          <TextInput
            value={email}
            style={[styles.input, { flex: 1 }]}
            editable={!busy}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            accessibilityLabel={'Crew email ' + (i + 1)}
            placeholder="Crew email address"
            onChangeText={(value) =>
              change({
                ...boat,
                emails: boat.emails.map((e, j) => (i === j ? value : e)),
              })
            }
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={'Remove email ' + (i + 1)}
            hitSlop={8}
            disabled={busy}
            onPress={() =>
              change({
                ...boat,
                emails:
                  boat.emails.length === 1
                    ? ['']
                    : boat.emails.filter((_, j) => j !== i),
              })
            }
          >
            <Ionicons name="close-circle-outline" size={26} color="#345571" />
          </Pressable>
        </View>
      ))}
      {boat.emails.length < 20 && (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => change({ ...boat, emails: [...boat.emails, ''] })}
        >
          <Text style={styles.link}>＋ Add another email</Text>
        </Pressable>
      )}
      <Text style={styles.copy}>
        You can add more photos, specifications and wartime service from My
        fleet later.
      </Text>
    </View>
  );
}
export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f4eddf' },
  content: { padding: 16, gap: 15, paddingBottom: 60 },
  card: {
    gap: 12,
    padding: 16,
    backgroundColor: '#fffefa',
    borderWidth: 1,
    borderColor: '#ddd6c8',
    borderRadius: 15,
  },
  title: { fontWeight: '800', color: '#102a43', fontSize: 22 },
  label: { fontWeight: '600', fontSize: 16, color: '#102a43' },
  copy: { fontSize: 15, lineHeight: 22, color: '#435972' },
  button: { padding: 14, borderRadius: 10, backgroundColor: '#edc672' },
  link: {
    color: '#105472',
    fontWeight: '600',
    paddingVertical: 8,
    fontSize: 16,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: {
    padding: 12,
    fontSize: 16,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#9dabb7',
    backgroundColor: 'white',
    color: '#102a43',
  },
});
