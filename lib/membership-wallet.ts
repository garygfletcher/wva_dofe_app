import { API_BASE_URL } from './api';

export class MembershipWalletError extends Error {
  constructor(message: string, public readonly status = 0) { super(message); }
}

export async function fetchMembershipPass(token: string): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(`${API_BASE_URL}/membership/apple-wallet`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.apple.pkpass' },
      signal: controller.signal,
      redirect: 'error',
    });
    if (!response.ok) {
      const message = response.status === 401 ? 'Please sign in again to get your membership card.'
        : response.status === 429 ? 'Please wait a minute before trying again.'
        : 'Your membership card is temporarily unavailable. Please try again shortly.';
      throw new MembershipWalletError(message, response.status);
    }
    if (!response.headers.get('content-type')?.includes('application/vnd.apple.pkpass')) {
      throw new MembershipWalletError('The membership service returned an invalid card. Please try again.');
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length < 4 || bytes.length > 2_000_000 || bytes[0] !== 80 || bytes[1] !== 75) {
      throw new MembershipWalletError('The membership card could not be read. Please try again.');
    }
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 8192) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
    }
    return btoa(binary);
  } catch (error) {
    if (error instanceof MembershipWalletError) throw error;
    throw new MembershipWalletError('Unable to download your membership card. Check your connection and try again.');
  } finally { clearTimeout(timeout); }
}

async function googleRequest(token: string, status = false) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(API_BASE_URL + '/membership/google-wallet' + (status ? '/status' : ''), {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
      redirect: 'error', signal: controller.signal,
    });
    if (!response.ok) throw new MembershipWalletError(response.status === 401
      ? 'Please sign in again.' : 'Your membership card is temporarily unavailable. Please try again later.', response.status);
    return await response.json();
  } finally { clearTimeout(timeout); }
}

export async function googleWalletAvailable(token: string): Promise<boolean> {
  return (await googleRequest(token, true)).available === true;
}

export async function googleWalletUrl(token: string): Promise<string> {
  const { url } = await googleRequest(token);
  if (typeof url !== 'string' || !/^https:\/\/pay\.google\.com\/gp\/v\/save\/[\w-]+\.[\w-]+\.[\w-]+$/.test(url)) {
    throw new MembershipWalletError('Invalid Google Wallet link.');
  }
  return url;
}
