import { API_BASE_URL } from '@/lib/api';

const SITE_BASE_URL = new URL(API_BASE_URL).origin;
const ADMIN_NEWS_CREATE_URL = `${API_BASE_URL}/admin/news`;

export type NewsStory = {
  id: number;
  title: string;
  slug: string;
  excerpt: string | null;
  body: string | null;
  tags: string[] | null;
  image_url: string | null;
  video_url: string | null;
  event_dates?: string | null;
  event_location?: string | null;
  published_at: string | null;
  category: NewsCategory | null;
};

export type NewsCategoryObject = {
  id?: number;
  name?: string | null;
  slug?: string | null;
};

export type NewsCategory = string | NewsCategoryObject;

export type NewsListMeta = {
  currentPage: number;
  lastPage: number;
  perPage: number;
  total: number;
};

export type FetchNewsStoriesInput = {
  section?: 'news' | 'events';
  category?: string | null;
  page?: number;
  perPage?: number;
};

export type CreateAdminNewsStoryInput = {
  authToken: string;
  title: string;
  tags?: string | null;
  body: string;
  excerpt?: string | null;
  videoUrl?: string | null;
  image?: {
    uri: string;
    name?: string;
    type?: string;
  } | null;
};

export async function fetchNewsStories(input: FetchNewsStoriesInput = {}) {
  const params = new URLSearchParams();

  if (input.section) params.set('section', input.section);
  if (input.category) {
    params.set('category', input.category);
  }

  if (input.page) {
    params.set('page', String(input.page));
  }

  if (input.perPage) {
    params.set('per_page', String(input.perPage));
  }

  const query = params.toString();
  const url = `${API_BASE_URL}/news${query ? `?${query}` : ''}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Unable to fetch news (${response.status})`);
  }

  const payload = (await response.json()) as {
    data?: NewsStory[];
    meta?: {
      current_page?: number;
      last_page?: number;
      per_page?: number;
      total?: number;
    };
    current_page?: number;
    last_page?: number;
    per_page?: number;
    total?: number;
  };

  const items = Array.isArray(payload.data) ? payload.data : [];
  const metaSource = payload.meta ?? payload;

  const meta: NewsListMeta = {
    currentPage: metaSource.current_page ?? input.page ?? 1,
    lastPage: metaSource.last_page ?? 1,
    perPage: metaSource.per_page ?? input.perPage ?? items.length,
    total: metaSource.total ?? items.length,
  };

  return { items, meta };
}

export async function fetchNewsStoryBySlug(slug: string) {
  const response = await fetch(`${API_BASE_URL}/news/${encodeURIComponent(slug)}`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Unable to fetch news story (${response.status})`);
  }

  const payload = (await response.json()) as { data?: NewsStory } | NewsStory;
  if ('data' in payload && payload.data) {
    return payload.data;
  }

  return payload as NewsStory;
}

export function normalizeNewsCategory(category: NewsStory['category']) {
  if (!category) {
    return { label: null, value: null };
  }

  if (typeof category === 'string') {
    const trimmed = category.trim();
    return { label: trimmed || null, value: trimmed || null };
  }

  const label = category.name?.trim() || category.slug?.trim() || null;
  const value = category.slug?.trim() || category.name?.trim() || null;

  return { label, value };
}

export function resolveNewsAssetUrl(url: string | null | undefined): string | null {
  if (!url) {
    return null;
  }

  const trimmed = url.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    const parsed = new URL(trimmed);
    if (['wartimemaritime.org', 'www.wartimemaritime.org'].includes(parsed.hostname)) {
      return SITE_BASE_URL + parsed.pathname + parsed.search + parsed.hash;
    }
    return trimmed;
  }

  if (trimmed.startsWith('//')) {
    return resolveNewsAssetUrl(`https:${trimmed}`);
  }

  return `${SITE_BASE_URL}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

export async function createAdminNewsStory(input: CreateAdminNewsStoryInput) {
  const rawToken = input.authToken.trim();
  const authorizationHeader = /^Bearer\s+/i.test(rawToken) ? rawToken : `Bearer ${rawToken}`;

  console.log('[AdminNews] Create story request', {
    url: ADMIN_NEWS_CREATE_URL,
    hasToken: Boolean(rawToken),
    tokenPreview: rawToken ? `${rawToken.slice(0, 12)}...` : null,
  });

  const formData = new FormData();
  formData.append('title', input.title);
  formData.append('body', input.body);

  if (input.tags?.trim()) {
    formData.append('tags', input.tags.trim());
  }

  if (input.excerpt?.trim()) {
    formData.append('excerpt', input.excerpt.trim());
  }

  if (input.videoUrl?.trim()) {
    formData.append('video_url', input.videoUrl.trim());
  }

  if (input.image?.uri) {
    formData.append('image', {
      uri: input.image.uri,
      name: input.image.name ?? 'upload.jpg',
      type: input.image.type ?? 'image/jpeg',
    } as never);
  }
  const performRequest = (headers: Record<string, string>) =>
    fetch(ADMIN_NEWS_CREATE_URL, {
      method: 'POST',
      headers,
      body: formData,
    });

  let response = await performRequest({
    Accept: 'application/json',
    Authorization: authorizationHeader,
  });

  if (response.status === 401 || response.status === 403) {
    console.log('[AdminNews] Retrying with raw token headers', {
      url: ADMIN_NEWS_CREATE_URL,
      status: response.status,
    });

    response = await performRequest({
      Accept: 'application/json',
      Authorization: rawToken,
      'X-API-TOKEN': rawToken,
    });
  }

  let data: unknown;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      typeof data === 'object' &&
      data !== null &&
      'message' in data &&
      typeof (data as { message?: unknown }).message === 'string'
        ? (data as { message: string }).message
        : `Unable to create story (${response.status})`;

    console.error('[AdminNews] Create story failed', {
      url: ADMIN_NEWS_CREATE_URL,
      status: response.status,
      message,
      response: data,
    });

    throw new Error(`${message} [url: ${ADMIN_NEWS_CREATE_URL}]`);
  }

  return data;
}
