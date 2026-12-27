import { API_BASE_URL } from './api';

export const WEBSITE_ORIGIN = new URL(API_BASE_URL).origin;
export type CourseLesson = {
  code: string; title: string; week_label: string; weeks: number[]; focus: string; url: string;
  suggested_minutes: number | null; minutes_spent: number;
  status: 'complete' | 'overdue' | 'in_progress' | 'not_started';
  due_date: string | null; overdue_days: number;
};
export type Course = {
  schema_version: number; title: string; lessons: CourseLesson[];
  progress: { completed_weeks: number; total_weeks: number; percent: number; minutes_spent: number };
  guardian_approved: boolean;
  certificate: { completion_date: string | null; days_remaining: number | null; date_reached: boolean };
};
export type CourseLaunch = { url: string; destination_url?: string; method: 'POST'; body: string; expires_in: number };
export class CourseApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}
async function request<T>(token: string, path: string, destination?: string, helpWeek?: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: destination ? 'POST' : 'GET',
    headers: { Accept: 'application/json', Authorization: `Bearer ${token.trim()}`, ...(destination ? { 'Content-Type': 'application/json' } : {}) },
    ...(destination ? { body: JSON.stringify({ destination, help_week: helpWeek }) } : {}),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new CourseApiError(data?.message || 'Unable to connect. Please try again.', response.status);
  return data as T;
}
export async function fetchCourse(token: string): Promise<Course> {
  const data = await request<Course>(token, '/course');
  if (data?.schema_version !== 1 || !Array.isArray(data.lessons)) throw new Error('Please update the app to load this course.');
  return data;
}
export async function launchCourse(token: string, destination: string, helpWeek?: string): Promise<CourseLaunch> {
  const launch = await request<CourseLaunch>(token, '/course/session', destination, helpWeek);
  if (launch?.method !== 'POST' || launch.url !== `${WEBSITE_ORIGIN}/app/course/open` || !/^ticket=[A-Za-z0-9]{64}$/.test(launch.body)) {
    throw new Error('Unable to open a secure lesson session.');
  }
  return launch;
}
export function isWebsiteUrl(value: string): boolean {
  try { return new URL(value).origin === WEBSITE_ORIGIN; } catch { return false; }
}

export type PublicLesson = Pick<CourseLesson, 'code' | 'title' | 'focus' | 'week_label' | 'suggested_minutes'>;

export async function fetchCatalogue(signal: AbortSignal): Promise<PublicLesson[]> {
  const response = await fetch(API_BASE_URL + '/course/catalogue', {
    headers: {Accept: 'application/json'}, signal, credentials: 'omit',
  });
  if (!response.ok) throw new Error('Activities unavailable');
  const data = await response.json();
  if (!Array.isArray(data?.lessons) || !data.lessons.length) throw new Error('No activities available');
  return data.lessons;
}
