import { API_BASE_URL } from './api';

export type FamilyStatus = {
  role: 'guardian' | 'sea_skills_participant';
  pending_family_email?: string | null;
  linked: boolean;
  status: 'unsubmitted' | 'pending' | 'approved' | 'rejected';
  today: string;
  feedback: string | null;
  invitations: { id: number; student_name: string; status: string }[];
};
export type Clip = { uri: string; name: string; type: string };
export class FamilyError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export async function familyRequest(token: string, action: '' | 'guardian' | 'verification' | 'invitations' = '',
  fields: Record<string, string> = {}, clip?: Clip | null): Promise<FamilyStatus> {
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) body.append(key, value.trim());
  if (clip) body.append('verification_video', clip as unknown as Blob);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), clip ? 300000 : 30000);
  try {
    const response = await fetch(API_BASE_URL + '/family' + (action ? '/' + action : ''), {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
      method: action ? 'POST' : 'GET', body: action ? body : undefined, signal: controller.signal,
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.role) {
      const message = response.status === 413 ? 'This video is too large. Record a shorter clip.'
        : response.status === 429 ? 'Please wait a minute before trying again.'
        : [409, 422].includes(response.status) && data?.message ? data.message
        : 'Could not confirm your changes. Check your connection and refresh your status.';
      throw new FamilyError(message, response.status);
    }
    return data;
  } finally { clearTimeout(timer); }
}
