import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/contexts/auth-context';
import { useGames } from '@/contexts/games-context';

export default function GamesScreen() {
  const { session } = useAuth();
  const { games, refresh, refreshing } = useGames();
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));
  return <SafeAreaView edges={['top','left','right']} style={s.page}>
    <FlatList data={games} keyExtractor={item => item.slug} refreshing={refreshing} onRefresh={refresh}
      contentContainerStyle={s.list}
      ListHeaderComponent={<View>
        <Text style={s.title}>Games</Text>
        <Text style={s.intro}>Wartime games · Ages 12+</Text>
        <Text style={s.body}>These immersive games tell fictional stories inspired by real wartime events. Step aboard and imagine what it might have been like to serve at sea or on Britain’s rivers.</Text>
        <Text style={s.hint}>Play in landscape. Your progress is saved at the start of each chapter.</Text>
      </View>}
      renderItem={({ item }) => {
        const action = !session ? 'Sign in to play' : item.chapter ? 'Continue chapter ' + item.chapter : 'Play game';
        return <Pressable accessibilityRole="button"
          onPress={() => session ? router.push({ pathname: '/game', params: { slug: item.slug } }) : router.push('/login')}
          style={({ pressed }) => [s.card, pressed && { opacity: 0.8 }]}>
          <Image source={{ uri: item.cover }} style={s.cover} />
          <View style={s.details}>
            <Text style={s.when}>{item.when}</Text>
            <Text style={s.name}>{item.name}</Text>
            <Text style={s.body}>{item.text}</Text>
            {item.chapter && <Text style={s.chapter}>{item.chapters[item.chapter - 1]}</Text>}
            <View style={s.action}>
              <Ionicons name="play" color="#f6d190" size={17} />
              <Text style={s.button}>{action}</Text>
            </View>
          </View>
        </Pressable>;
      }} />
  </SafeAreaView>;
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f3ead6' },
  list: { padding: 18, gap: 22, maxWidth: 640, width: '100%', alignSelf: 'center' },
  title: { fontFamily: 'PlayfairDisplay_900Black', fontSize: 40, color: '#102a43' },
  intro: { marginVertical: 6, fontWeight: '700', fontSize: 18, color: '#75431e' },
  hint: { marginTop: 10, color: '#43596b', fontSize: 15, lineHeight: 21 },
  card: { backgroundColor: '#fffcf5', borderRadius: 14, overflow: 'hidden' },
  cover: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#102a43' },
  details: { padding: 16, gap: 7 },
  when: { color: '#75431e', fontWeight: '700', letterSpacing: 0.6 },
  name: { color: '#102a43', fontFamily: 'PlayfairDisplay_700Bold', fontSize: 25 },
  body: { color: '#294459', fontSize: 16, lineHeight: 23 },
  chapter: { fontWeight: '600', color: '#75431e', fontSize: 16, marginTop: 6 },
  action: { marginTop: 6, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, backgroundColor: '#102a43', padding: 14, borderRadius: 9 },
  button: { color: 'white', fontWeight: '700', fontSize: 16 },
});
