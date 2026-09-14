import { parseAppData } from './storage';
import type { AppData } from './storage';

const ENDPOINT = '/api/data';

export async function fetchRemote(): Promise<AppData | null> {
  try {
    const response = await fetch(ENDPOINT);
    if (!response.ok) {
      return null;
    }

    const json = await response.json();
    return json === null ? null : parseAppData(json);
  } catch {
    return null;
  }
}

export async function pushRemote(data: AppData): Promise<void> {
  try {
    await fetch(ENDPOINT, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(data),
    });
  } catch {
    // Offline or unreachable: the local copy remains authoritative until the next successful sync.
  }
}
