import { API_BASE_URL } from './api';

export type BoatDraft = { name: string; photo: string; emails: string[] };
export const emptyBoat = (): BoatDraft => ({
  name: '',
  photo: '',
  emails: [''],
});
export function boatPayload(boat: BoatDraft) {
  const emails = boat.emails.map((e) => e.toLowerCase().trim()).filter(Boolean);
  if (!boat.name.trim()) throw new Error('Enter your boat name.');
  if (emails.some((e) => !/^\S+@\S+\.\S+$/.test(e)))
    throw new Error('Check each crew email address.');
  if (new Set(emails).size !== emails.length)
    throw new Error('Enter each crew email only once.');
  return {
    boat_name: boat.name.trim(),
    crew_emails: emails,
    boat_photo: boat.photo || undefined,
  };
}
export function photoBody(fields: Record<string, unknown>, key: string) {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    if (value == null) continue;
    if (name === key)
      body.append(key, {
        uri: value,
        type: 'image/jpeg',
        name: 'vessel.jpg',
      } as unknown as Blob);
    else if (Array.isArray(value))
      value.forEach((v) => body.append(name + '[]', String(v)));
    else
      body.append(
        name,
        typeof value === 'boolean' ? (value ? '1' : '0') : String(value),
      );
  }
  return body;
}
export function invitationToken(value: string) {
  const match = value
    .trim()
    .match(
      /^https:\/\/(?:www\.)?wartimevessels\.org\/crew\/join\/([a-zA-Z0-9]{64})$/,
    );
  if (!match)
    throw new Error('Paste the full WVA invitation link from your email.');
  return match[1];
}
export async function fleetApi<T>(
  token: string | undefined,
  path: string,
  method = 'GET',
  data?: Record<string, unknown>,
): Promise<T> {
  const file = data?.boat_photo ? 'boat_photo' : data?.photo ? 'photo' : '';
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), file ? 120000 : 30000);
  try {
    const response = await fetch(API_BASE_URL + path, {
      method,
      headers: {
        Accept: 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(!file ? { 'Content-Type': 'application/json' } : {}),
      },
      body: data
        ? file
          ? photoBody(data, file)
          : JSON.stringify(data)
        : undefined,
      signal: controller.signal,
      redirect: 'error',
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result)
      throw new Error(
        response.status === 410
          ? 'This invitation has expired or has been used. Ask for a new invitation.'
          : response.status === 429
            ? 'Please wait a minute before trying again.'
            : response.status === 401
              ? 'Sign in again to continue.'
              : response.status === 413
                ? 'Choose a smaller photo.'
                : response.status < 500 && result?.message
                  ? result.message
                  : 'Unable to confirm the request. Refresh before trying again.',
      );
    return result;
  } finally {
    clearTimeout(timer);
  }
}
