const CLIENT_ID_KEY = 'zuko-client-id-v1';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

let cachedId: string | null = null;

export function getClientId(): string {
  if (cachedId) return cachedId;
  try {
    const saved = window.localStorage.getItem(CLIENT_ID_KEY);
    if (saved && UUID_RE.test(saved)) {
      cachedId = saved.toLowerCase();
      return cachedId;
    }
    const fresh = generateUuid().toLowerCase();
    window.localStorage.setItem(CLIENT_ID_KEY, fresh);
    cachedId = fresh;
    return fresh;
  } catch {
    cachedId = generateUuid().toLowerCase();
    return cachedId;
  }
}

export function resetClientId(): string {
  const fresh = generateUuid().toLowerCase();
  cachedId = fresh;
  try {
    window.localStorage.setItem(CLIENT_ID_KEY, fresh);
  } catch {
    // ignore storage errors
  }
  return fresh;
}
