import { API_BASE_URL } from './api';
import { type CourseLaunch, WEBSITE_ORIGIN } from './course';

export type Game = {
  slug: string;
  name: string;
  text: string;
  when: string;
  cover: string;
  chapters: string[];
  chapter: number | null;
};
export type Catalogue = { canPlay: boolean; betaOnly: boolean; games: Game[] };

async function request(path: string, token?: string, method = 'GET') {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(API_BASE_URL + '/games' + path, {
      method, signal: controller.signal, credentials: 'omit',
      headers: { Accept: 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
    });
    if (!response.ok) throw new Error('Games unavailable');
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function catalogue(token?: string): Promise<Catalogue> {
  const data = await request(token ? '' : '/catalogue', token);
  if (!Array.isArray(data?.games)) throw new Error('Games unavailable');
  return { canPlay: !!token && data.visible === true, betaOnly: data.visible !== true, games: data.games };
}

export async function launchGame(token: string, slug: string): Promise<CourseLaunch> {
  if (!/^[a-z-]+$/.test(slug)) throw new Error('Unknown game');
  const ticket = await request('/' + slug + '/session', token, 'POST');
  if (ticket?.method !== 'POST' || ticket.url !== WEBSITE_ORIGIN + '/app/course/open' ||
      !/^ticket=[A-Za-z0-9]{64}$/.test(ticket.body)) throw new Error('Invalid game session');
  return ticket;
}
