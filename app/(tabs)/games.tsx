import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/contexts/auth-context';
import { useGames } from '@/contexts/games-context';

export default function GamesScreen() {
  const { session } = useAuth();
  const { games, canPlay, betaOnly, failed, refresh, refreshing } = useGames();
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));
  return <SafeAreaView edges={['top','left','right']} style={s.page}>
    <FlatList data={games} keyExtractor={item => item.slug} refreshing={refreshing} onRefresh={refresh}
      contentContainerStyle={s.list}
      ListHeaderComponent={<View>
        <Text style={s.title}>Games</Text>
        <Text style={s.intro}>Wartime games · Ages 12+</Text>
        <Text style={s.body}>These immersive games tell fictional stories inspired by real wartime events. Step aboard and imagine what it might have been like to serve at sea or on Britain’s rivers.</Text>
        <Text style={s.hint}>{failed ? 'Games couldn’t load. Pull down to try again.'
          : refreshing && !games.length ? 'Checking access…'
          : canPlay ? 'Play in landscape. Your progress is saved at the start of each chapter.'
          : session ? 'You can browse all games. Only beta testers can play for now.'
          : betaOnly ? 'Only beta testers can play for now. Sign in with your beta account to play.'
          : 'Sign in to play and save your progress.'}</Text>
        {!session && !failed && !games.length && !refreshing &&
          <Pressable accessibilityRole="button" onPress={() => router.push('/login')} style={s.action}>
            <Text style={s.button}>Sign in</Text>
          </Pressable>}
      </View>}
      renderItem={({ item }) => {
        const locked = !!session && !canPlay;
        const action = !session ? (betaOnly ? 'Beta tester sign-in' : 'Sign in to play')
          : locked ? 'Beta testers only' : item.chapter ? 'Continue chapter ' + item.chapter : 'Play game';
        return <Pressable accessibilityRole="button" disabled={locked} accessibilityState={{ disabled: locked }}
          onPress={() => canPlay ? router.push({ pathname: '/game', params: { slug: item.slug } }) : router.push('/login')}
          style={({ pressed }) => [s.card, pressed && { opacity: 0.8 }]}>
          <Image source={{ uri: item.cover }} style={s.cover} />
          <View style={s.details}>
            <Text style={s.when}>{item.when}</Text>
            <Text style={s.name}>{item.name}</Text>
            <Text style={s.body}>{item.text}</Text>
            {canPlay && item.chapter && <Text style={s.chapter}>{item.chapters[item.chapter - 1]}</Text>}
            <View style={s.action}>
              <Ionicons name={canPlay ? 'play' : 'lock-closed'} color="#f6d190" size={17} />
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
