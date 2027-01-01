import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, Linking, Alert, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import RenderHtml from 'react-native-render-html';
import {WEBSITE_ORIGIN} from '@/lib/course';
import { fetchNewsStoryBySlug, normalizeNewsCategory, resolveNewsAssetUrl, type NewsStory } from '@/lib/news-stories';

export default function NewsStoryScreen() {
  const {width}=useWindowDimensions();
  const openLink=async(href:string)=>{try{const url=new URL(href,WEBSITE_ORIGIN);if(['wartimemaritime.org','www.wartimemaritime.org'].includes(url.hostname))url.hostname='www.wartimevessels.org';if(['https:','http:','mailto:','tel:'].includes(url.protocol))await Linking.openURL(url.href)}catch{Alert.alert('Unable to open link','Please try again.')}};
  const params = useLocalSearchParams<{ slug?: string }>();
  const slug = typeof params.slug === 'string' ? params.slug : '';

  const [story, setStory] = useState<NewsStory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [imageViewerOpen, setImageViewerOpen] = useState(false);

  useEffect(() => {
    const run = async () => {
      if (!slug) {
        setError('Missing story slug.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError('');

      try {
        const response = await fetchNewsStoryBySlug(slug);
        setStory(response);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load story.');
      } finally {
        setLoading(false);
      }
    };

    void run();
  }, [slug]);

  const imageUrl = story ? resolveNewsAssetUrl(story.image_url) : null;
  const plain=(text:string)=>text.replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim();
  const showExcerpt=!!story?.excerpt&&(!story.body||!plain(story.body).startsWith(plain(story.excerpt).replace(/(?:\.\.\.|…)$/,'').slice(0,120)));

  return (
    <SafeAreaView style={styles.screen} edges={['left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.paper}>
          {loading && (
            <View style={styles.centerRow}>
              <ActivityIndicator size="large" color="#2b1f12" />
            </View>
          )}

          {!!error && <Text style={styles.errorText}>{error}</Text>}

          {!loading && !error && story && (
            <>
              {!!imageUrl && (
                <Pressable onPress={() => setImageViewerOpen(true)} accessibilityRole="button">
                  <Image source={{ uri: imageUrl }} style={styles.heroImage} resizeMode="cover" />
                </Pressable>
              )}
              <Text style={styles.kicker}>{normalizeNewsCategory(story.category).label ?? 'News story'}</Text>
              <Text style={styles.title}>{story.title}</Text>
              <Text style={styles.meta}>{story.event_dates || formatDate(story.published_at)}</Text>
              {!!story.event_location && <Text style={styles.meta}>{story.event_location}</Text>}

              {showExcerpt && <Text style={styles.excerpt}>{story.excerpt?.replace(/<[^>]*>/g,'')}</Text>}
              {!!story.body && <RenderHtml contentWidth={width-80} source={{html:story.body,baseUrl:WEBSITE_ORIGIN}} enableCSSInlineProcessing={false} ignoredDomTags={['script','style','iframe','form']} baseStyle={{fontSize:16,lineHeight:26,color:'#475569'}} tagsStyles={{p:{marginTop:0,marginBottom:16},h2:{fontSize:22,lineHeight:28,color:'#102a43'},h3:{fontSize:20,lineHeight:26,color:'#102a43'},a:{color:'#102a43',textDecorationLine:'underline'},li:{marginBottom:8},img:{borderRadius:12}}} renderersProps={{a:{onPress:(_event,href)=>void openLink(href)}}}/>}
            </>
          )}
        </View>
      </ScrollView>
      <Modal
        visible={imageViewerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setImageViewerOpen(false)}>
        <View style={styles.modalBackdrop}>
          <Pressable style={styles.modalClose} onPress={() => setImageViewerOpen(false)}>
            <Text style={styles.modalCloseText}>Close</Text>
          </Pressable>
          {!!imageUrl && <Image source={{ uri: imageUrl }} style={styles.fullscreenImage} resizeMode="contain" />}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function formatDate(value: string | null) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString();
}

const ink = '#102a43';

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f3ead6',
  },
  content: {
    padding: 20,
  },
  paper: {
    backgroundColor: '#fffdf7',
    padding: 20,
    borderRadius:16,
    borderWidth:1,
    borderColor:'#ded5c3',
    gap: 14,
  },
  centerRow: {
    paddingVertical: 18,
    alignItems: 'center',
  },
  errorText: {
    color: '#8b0000',
  },
  kicker: {
    color: '#526375',
    textTransform: 'uppercase',
    fontSize: 12,
    letterSpacing: 0.6,
  },
  heroImage: {
    width: '100%',
    height: 220,
    borderWidth: 1,
    borderColor:'#ded5c3',
    borderRadius:12,
    backgroundColor:'#e3dbc9',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.94)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalClose: {
    position: 'absolute',
    top: 56,
    right: 16,
    zIndex: 10,
    borderWidth: 1,
    borderColor: '#fff',
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  modalCloseText: {
    color: '#fff',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  fullscreenImage: {
    width: '100%',
    height: '100%',
  },
  title: {
    color: ink,
    fontSize: 28,
    lineHeight: 34,
    fontWeight:'800',
  },
  meta: {
    color: '#526375',
    fontSize: 13,
  },
  excerpt: {
    color: ink,
    fontSize: 18,
    lineHeight: 25,
  },
  body: {
    color: ink,
    fontSize: 16,
    lineHeight: 25,
  },
});
