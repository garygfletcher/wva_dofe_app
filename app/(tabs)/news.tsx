import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {Ionicons} from '@expo/vector-icons';
import { fetchNewsStories, normalizeNewsCategory, resolveNewsAssetUrl, type NewsStory } from '@/lib/news-stories';
import { subscribeTabRefresh } from '@/lib/tab-refresh';

const PAGE_SIZE = 50;
const TOP_FILTERS = [
  { label: 'For Sale', value: 'tag:for sale' },
  { label: 'Loss Report', value: 'tag:loss report' },
];

export default function NewsTabScreen() {
  const router = useRouter();

  const [stories, setStories] = useState<NewsStory[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  const [activeFilter, setActiveFilter] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);

  const loadFirstPage = useCallback(
    async (filter?: string | null, asRefresh = false) => {
      if (asRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError('');

      const selectedFilter = filter ?? activeFilter;
      try {
        const { items, meta } = await fetchNewsStories({
          category: getCategoryFilterValue(selectedFilter),
          page: 1,
          perPage: PAGE_SIZE,
        });

        setStories(items);
        setPage(meta.currentPage);
        setLastPage(meta.lastPage);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load news stories.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeFilter]
  );

  useEffect(() => {
    void loadFirstPage(activeFilter);
  }, [activeFilter, loadFirstPage]);

  useEffect(() => {
    return subscribeTabRefresh('news', () => {
      setActiveFilter(null);
      void loadFirstPage(null, false);
    });
  }, [loadFirstPage]);

  const loadMore = async () => {
    if (loadingMore || loading || refreshing || page >= lastPage) {
      return;
    }

    setLoadingMore(true);

    try {
      const nextPage = page + 1;
      const { items, meta } = await fetchNewsStories({
        category: getCategoryFilterValue(activeFilter),
        page: nextPage,
        perPage: PAGE_SIZE,
      });

      setStories((prev) => [...prev, ...items]);
      setPage(meta.currentPage);
      setLastPage(meta.lastPage);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load more stories.');
    } finally {
      setLoadingMore(false);
    }
  };

  const categories = useMemo(() => {
    const seen = new Set<string>();
    const items: { label: string; value: string }[] = [];

    for (const story of stories) {
      const normalized = normalizeNewsCategory(story.category);
      if (!normalized.label || !normalized.value || seen.has(normalized.value)) {
        continue;
      }

      seen.add(normalized.value);
      items.push({ label: normalized.label, value: normalized.value });
    }

    return items;
  }, [stories]);

  const filterChips = useMemo(() => {
    const seen = new Set<string>();
    const chips: { label: string; value: string | null }[] = [{ label: 'All', value: null }];

    for (const topFilter of TOP_FILTERS) {
      if (seen.has(topFilter.value)) {
        continue;
      }
      seen.add(topFilter.value);
      chips.push({ label: topFilter.label, value: topFilter.value });
    }

    for (const category of categories) {
      const value = `category:${category.value}`;
      if (seen.has(value)) {
        continue;
      }
      seen.add(value);
      chips.push({ label: category.label, value });
    }

    return chips;
  }, [categories]);

  const activeFilterLabel = useMemo(
    () => filterChips.find((chip) => chip.value === activeFilter)?.label ?? null,
    [activeFilter, filterChips]
  );

  const visibleStories = useMemo(() => {
    const tagFilter = getTagFilterValue(activeFilter);
    if (!tagFilter) {
      return stories;
    }

    return stories.filter((story) =>
      Array.isArray(story.tags) &&
      story.tags.some((tag) => normalizeTagValue(tag) === normalizeTagValue(tagFilter))
    );
  }, [activeFilter, stories]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadFirstPage(activeFilter, true)} />}>
        <View style={styles.paper}>
          <View style={styles.headingRow}><View style={styles.headingIcon}><Ionicons name="newspaper-outline" size={28} color="#102a43"/></View><View style={{flex:1,gap:4}}><Text style={styles.headline}>News</Text><Text style={styles.storyExcerpt}>Stories from our maritime community</Text></View></View>

          {filterChips.length > 0 && (
            <View style={styles.categoryRow}>
              {filterChips.map((category) => (
                <Pressable
                  accessibilityRole="button" accessibilityState={{selected:activeFilter===category.value}} key={category.value ?? 'all'}
                  style={[styles.categoryChip, activeFilter === category.value && styles.categoryChipActive]}
                  onPress={() => setActiveFilter(category.value)}>
                  <Text style={[styles.categoryChipText,activeFilter===category.value&&{color:'white'}]}>{category.label}</Text>
                </Pressable>
              ))}
            </View>
          )}

          {!!activeFilterLabel && <Text style={styles.activeFilter}>Filtering: {activeFilterLabel}</Text>}

          {loading && (
            <View style={styles.centerRow}>
              <ActivityIndicator size="large" color="#2b1f12" />
            </View>
          )}

          {!!error && <Text style={styles.errorText}>{error}</Text>}

          {!loading && !error && visibleStories.length === 0 && (
            <Text style={styles.emptyText}>No approved stories found for this filter.</Text>
          )}

          {!loading && !error && visibleStories.length > 0 && (
            <View style={styles.listWrap}>
              {visibleStories.map((story) => {
                const storyImageUrl = resolveNewsAssetUrl(story.image_url);

                return (
                  <Pressable
                    key={story.id}
                    style={styles.storyCard}
                    onPress={() => router.push((`/news/${story.slug}`) as never)}>
                    {!!storyImageUrl && (
                      <Image source={{ uri: storyImageUrl }} style={styles.storyImage} resizeMode="cover" />
                    )}
                    <View style={styles.storyContent}><Text style={styles.storyTitle}>{story.title}</Text>
                    {!!story.excerpt && <Text numberOfLines={3} style={styles.storyExcerpt}>{story.excerpt.replace(/<[^>]*>/g,'')}</Text>}
                    <View style={styles.metaRow}>
                      <Text style={styles.metaText}>{normalizeNewsCategory(story.category).label ?? 'WVA news'}</Text>
                      <Text style={styles.metaText}>{formatDate(story.published_at)}</Text>
                    </View><Text style={styles.readLink}>Read the story →</Text></View>
                  </Pressable>
                );
              })}
            </View>
          )}

          {!loading && !error && page < lastPage && (
            <Pressable style={styles.loadMoreButton} onPress={() => void loadMore()}>
              <Text style={styles.loadMoreText}>{loadingMore ? 'Loading...' : 'Load more stories'}</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function formatDate(value: string | null) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString();
}

function getCategoryFilterValue(filter: string | null | undefined) {
  if (!filter || !filter.startsWith('category:')) {
    return null;
  }
  const value = filter.replace('category:', '').trim();
  return value || null;
}

function getTagFilterValue(filter: string | null | undefined) {
  if (!filter || !filter.startsWith('tag:')) {
    return null;
  }
  const value = filter.replace('tag:', '').trim();
  return value || null;
}

function normalizeTagValue(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

const styles=StyleSheet.create({
 screen:{flex:1,backgroundColor:'#f3ead6'},content:{padding:20,paddingBottom:36},paper:{gap:18},headingRow:{flexDirection:'row',gap:14,alignItems:'center',paddingVertical:8},headingIcon:{width:58,height:58,borderRadius:29,backgroundColor:'#fffdf7',alignItems:'center',justifyContent:'center'},headline:{fontSize:28,lineHeight:34,fontWeight:'800',color:'#102a43'},categoryRow:{flexDirection:'row',flexWrap:'wrap',gap:8},categoryChip:{borderWidth:1,borderColor:'#ded5c3',borderRadius:22,paddingHorizontal:16,paddingVertical:12,backgroundColor:'#fffdf7'},categoryChipActive:{backgroundColor:'#102a43',borderColor:'#102a43'},categoryChipText:{fontSize:14,fontWeight:'600',color:'#102a43'},activeFilter:{fontSize:14,color:'#526375'},centerRow:{padding:24,alignItems:'center'},errorText:{color:'#9b2636',fontSize:16},emptyText:{fontSize:16,color:'#475569'},listWrap:{gap:18},storyCard:{borderRadius:16,overflow:'hidden',borderWidth:1,borderColor:'#ded5c3',backgroundColor:'#fffdf7'},storyContent:{padding:20,gap:12},storyImage:{width:'100%',height:190,backgroundColor:'#e3dbc9'},storyTitle:{fontSize:20,lineHeight:26,fontWeight:'700',color:'#102a43'},storyExcerpt:{fontSize:16,lineHeight:24,color:'#475569'},metaRow:{flexDirection:'row',justifyContent:'space-between',flexWrap:'wrap',gap:8},metaText:{fontSize:13,color:'#526375'},readLink:{fontSize:16,fontWeight:'700',color:'#102a43'},loadMoreButton:{minHeight:52,backgroundColor:'#102a43',borderRadius:12,alignItems:'center',justifyContent:'center'},loadMoreText:{color:'white',fontWeight:'700',fontSize:16}
});
