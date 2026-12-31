import { Redirect } from 'expo-router';
import { useMemo, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChronicleFonts } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { isAdminUser } from '@/lib/auth';
import { createAdminNewsStory } from '@/lib/news-stories';

export default function AdminTabScreen() {
  const { session } = useAuth();
  const isAdmin = useMemo(() => isAdminUser(session?.user), [session?.user]);

  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [title, setTitle] = useState('');
  const [tags, setTags] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [body, setBody] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [imageFile, setImageFile] = useState<{ uri: string; name?: string; type?: string } | null>(null);

  if (!isAdmin) {
    return <Redirect href="/(tabs)" />;
  }

  const resetForm = () => {
    setTitle('');
    setTags('');
    setExcerpt('');
    setBody('');
    setVideoUrl('');
    setImageFile(null);
    setError('');
  };

  const onClose = () => {
    setShowForm(false);
    setError('');
  };

  const onPickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.9,
    });

    if (result.canceled || result.assets.length === 0) {
      return;
    }

    const asset = result.assets[0];
    const manipulated = await ImageManipulator.manipulate(asset.uri)
      .renderAsync()
      .then((image) => image.saveAsync({ compress: 0.9, format: SaveFormat.JPEG }));

    const baseName = (asset.fileName ?? 'upload').replace(/\.[^/.]+$/, '');
    setImageFile({
      uri: manipulated.uri,
      name: `${baseName || 'upload'}.jpg`,
      type: 'image/jpeg',
    });
  };

  const onSubmit = async () => {
    if (!session?.token) {
      setError('Not authenticated. Please sign in again.');
      return;
    }

    console.log('[AdminNews] Submit pressed', {
      hasSessionToken: Boolean(session.token),
      tokenPreview: session.token ? `${session.token.slice(0, 12)}...` : null,
    });

    if (!title.trim() || !body.trim()) {
      setError('Title and body are required.');
      return;
    }

    setSubmitting(true);
    setError('');
    setSuccess('');

    try {
      await createAdminNewsStory({
        authToken: session.token,
        title: title.trim(),
        tags,
        body,
        excerpt,
        videoUrl,
        image: imageFile,
      });

      setSuccess('Story submitted.');
      resetForm();
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit story.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.paper}>
          <Text style={styles.headline}>Admin</Text>
          <Text style={styles.copy}>Create and publish a news story from the app.</Text>

          <Pressable style={styles.primaryButton} onPress={() => setShowForm(true)}>
            <Text style={styles.primaryButtonText}>Add Story</Text>
          </Pressable>

          {!!success && <Text style={styles.successText}>{success}</Text>}
          {!!error && <Text style={styles.errorText}>{error}</Text>}
        </View>
      </ScrollView>

      <Modal visible={showForm} animationType="slide" transparent onRequestClose={onClose}>
        <View style={styles.modalBackdrop}>
          <ScrollView
            contentContainerStyle={styles.modalScrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Add Story</Text>

              <Text style={styles.label}>Title *</Text>
              <TextInput
                style={styles.input}
                value={title}
                onChangeText={setTitle}
                placeholder="Story title"
                placeholderTextColor="#8c7a63"
              />

              <Text style={styles.label}>Tags</Text>
              <TextInput
                style={styles.input}
                value={tags}
                onChangeText={setTags}
                placeholder="restoration, ww2 service"
                placeholderTextColor="#8c7a63"
              />

              <Text style={styles.label}>Excerpt</Text>
              <TextInput
                style={styles.input}
                value={excerpt}
                onChangeText={setExcerpt}
                placeholder="Short summary"
                placeholderTextColor="#8c7a63"
              />

              <Text style={styles.label}>Body *</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                multiline
                value={body}
                onChangeText={setBody}
                placeholder="<p>Work completed this week...</p>"
                placeholderTextColor="#8c7a63"
                textAlignVertical="top"
              />

              <Text style={styles.label}>Video URL (optional)</Text>
              <TextInput
                style={styles.input}
                value={videoUrl}
                onChangeText={setVideoUrl}
                placeholder="https://www.youtube.com/watch?v=..."
                placeholderTextColor="#8c7a63"
                autoCapitalize="none"
              />

              <Text style={styles.label}>Image (optional)</Text>
              <Pressable style={styles.secondaryButton} onPress={() => void onPickImage()} disabled={submitting}>
                <Text style={styles.secondaryButtonText}>Upload Image</Text>
              </Pressable>
              {!!imageFile?.name && <Text style={styles.fileText}>Selected: {imageFile.name}</Text>}

              {!!error && <Text style={styles.errorText}>{error}</Text>}

              <View style={styles.actionsRow}>
                <Pressable
                  style={[styles.secondaryButton, styles.actionButton]}
                  onPress={onClose}
                  disabled={submitting}>
                  <Text style={styles.secondaryButtonText}>Cancel</Text>
                </Pressable>

                <Pressable
                  style={[styles.primaryButton, styles.actionButton]}
                  onPress={() => void onSubmit()}
                  disabled={submitting}>
                  {submitting ? (
                    <ActivityIndicator color="#2b1f12" />
                  ) : (
                    <Text style={styles.primaryButtonText}>Submit</Text>
                  )}
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const ink = '#2b1f12';

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#e8dbc0',
  },
  content: {
    padding: 14,
  },
  paper: {
    backgroundColor: '#f3ead6',
    borderWidth: 1,
    borderColor: 'rgba(43,31,18,0.2)',
    padding: 14,
    gap: 10,
  },
  headline: {
    color: ink,
    fontFamily: ChronicleFonts.headingBlack,
    fontSize: 34,
  },
  copy: {
    color: ink,
    fontFamily: ChronicleFonts.body,
    fontSize: 15,
    lineHeight: 22,
  },
  primaryButton: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: ink,
    backgroundColor: 'rgba(236,198,110,0.85)',
    borderRadius: 4,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  primaryButtonText: {
    color: ink,
    fontFamily: ChronicleFonts.bodySemiBold,
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  secondaryButton: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: ink,
    backgroundColor: 'rgba(243,234,214,0.8)',
    borderRadius: 4,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  secondaryButtonText: {
    color: ink,
    fontFamily: ChronicleFonts.bodySemiBold,
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  successText: {
    color: '#1f5d2f',
    fontFamily: ChronicleFonts.bodySemiBold,
    fontSize: 14,
  },
  errorText: {
    color: '#8b0000',
    fontFamily: ChronicleFonts.bodySemiBold,
    fontSize: 14,
  },
  fileText: {
    color: ink,
    fontFamily: ChronicleFonts.body,
    fontSize: 13,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.32)',
    justifyContent: 'center',
    padding: 12,
  },
  modalScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  modalCard: {
    width: '100%',
    backgroundColor: '#f3ead6',
    borderWidth: 1,
    borderColor: 'rgba(43,31,18,0.35)',
    padding: 14,
    gap: 8,
  },
  modalTitle: {
    color: ink,
    fontFamily: ChronicleFonts.heading,
    fontSize: 26,
    marginBottom: 4,
  },
  label: {
    color: '#6b5a46',
    fontFamily: ChronicleFonts.bodySemiBold,
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  input: {
    borderWidth: 1,
    borderColor: 'rgba(43,31,18,0.35)',
    backgroundColor: '#fff8ea',
    color: ink,
    fontFamily: ChronicleFonts.body,
    minHeight: 42,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 15,
  },
  textArea: {
    minHeight: 130,
  },
  actionsRow: {
    marginTop: 6,
    flexDirection: 'row',
    gap: 10,
  },
  actionButton: {
    flex: 1,
  },
});
