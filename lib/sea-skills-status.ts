import { API_BASE_URL } from '@/lib/api';

export type SeaSkillsStatus = 'pending' | 'finished';

export type SeaSkillsActivity = {
  activity_id: number;
  week_number: number;
  code: string;
  title: string;
  completed_at: string | null;
  minutes_spent: number | null;
  auto_completed: number | boolean | null;
  status: SeaSkillsStatus;
};

export type SeaSkillsStatusResponse = {
  user: {
    id: number;
    name: string;
    email: string;
  };
  activities: SeaSkillsActivity[];
};

export class SeaSkillsStatusError extends Error {
  status: number;
  debug?: {
    url: string;
    userId: number;
    tokenPreview: string;
    responseSnippet: string | null;
  };

  constructor(
    message: string,
    status: number,
    debug?: {
      url: string;
      userId: number;
      tokenPreview: string;
      responseSnippet: string | null;
    }
  ) {
    super(message);
    this.name = 'SeaSkillsStatusError';
    this.status = status;
    this.debug = debug;
  }
}

export async function fetchSeaSkillsStatus(input: {
  userId: number;
  token: string;
}): Promise<SeaSkillsStatusResponse> {
  const normalizedToken = input.token.trim();
  const url = `${API_BASE_URL}/sea-skills/status/${input.userId}`;
  const tokenPreview =
    normalizedToken.length > 12
      ? `${normalizedToken.slice(0, 6)}...${normalizedToken.slice(-4)}`
      : `${normalizedToken.slice(0, 2)}...`;

  const performRequest = async (headers: Record<string, string>) =>
    fetch(url, {
      method: 'GET',
      credentials: 'include',
      headers,
    });

  let response = await performRequest({
    Accept: 'application/json',
    Authorization: `Bearer ${normalizedToken}`,
  });

  // Some deployments expect a raw token header instead of Bearer.
  if (response.status === 401 || response.status === 403) {
    response = await performRequest({
      Accept: 'application/json',
      Authorization: normalizedToken,
      'X-API-TOKEN': normalizedToken,
    });
  }

  const raw = await response.text();

  let data: unknown = null;

  try {
    data = raw ? (JSON.parse(raw) as unknown) : null;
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
        : typeof data === 'object' &&
            data !== null &&
            'error' in data &&
            typeof (data as { error?: unknown }).error === 'string'
          ? (data as { error: string }).error
          : raw
            ? `Unable to load lesson status (${response.status}): ${raw.slice(0, 200)}`
            : `Unable to load lesson status (${response.status})`;

    throw new SeaSkillsStatusError(message, response.status, {
      url,
      userId: input.userId,
      tokenPreview,
      responseSnippet: raw ? raw.slice(0, 400) : null,
    });
  }

  if (
    typeof data !== 'object' ||
    data === null ||
    !('activities' in data) ||
    !Array.isArray((data as { activities?: unknown }).activities)
  ) {
    throw new Error('Unexpected lesson status response from server.');
  }

  return data as SeaSkillsStatusResponse;
}
