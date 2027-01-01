import { API_BASE_URL } from './api';

type Message = { name: string; email: string; subject: string; message: string };

export async function sendContact(message: Message, requestId: string, token?: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(API_BASE_URL + (token ? '/contact' : '/contact/guest'), {
      method: 'POST',
      credentials: 'omit',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      body: JSON.stringify({ ...message, request_id: requestId }),
    });
    const data = await response.json().catch(() => null);
    if (response.status === 401) throw new Error('Your sign-in has expired. Sign in again before sending.');
    if (response.status === 429) throw new Error('Please wait a minute before trying again.');
    if (response.status === 422) {
      throw new Error(Object.values(data?.errors ?? {}).flat().join('\n') || 'Please check your message and contact details.');
    }
    if (response.status !== 201 || !Number.isInteger(data?.id)) {
      throw new Error('We couldn’t confirm delivery. Your message is still here. Please try again.');
    }
  } finally {
    clearTimeout(timer);
  }
}
