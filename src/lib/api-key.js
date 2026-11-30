// API-key sign-in: the key from `yarn bootstrap` or scripts/compose-setup.sh,
// kept in this browser and sent as a bearer token.
import { normaliseOrigin } from './backend';

const KEY = 'aplisay.api_key';
const LABEL = 'aplisay.api_key_label';

function read(name) {
  try { return localStorage.getItem(name) || ''; } catch { return ''; }
}

export function getApiKey() { return read(KEY); }
export function getApiKeyLabel() { return read(LABEL) || 'API key'; }

export function setApiKey(key, label) {
  try {
    localStorage.setItem(KEY, key);
    if (label) localStorage.setItem(LABEL, label);
    else localStorage.removeItem(LABEL);
  } catch { /* storage unavailable */ }
}

export function clearApiKey() {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(LABEL);
  } catch { /* storage unavailable */ }
}

// Checks a key against a server before anything is saved.
// Resolves to { origin, me } or throws an Error with a message for the user.
export async function checkApiKey(server, key) {
  let origin;
  try { origin = normaliseOrigin(server); } catch { origin = ''; }
  if (!origin) throw new Error('Enter the address of the API server');
  if (!key) throw new Error('Enter an API key');
  let res;
  try {
    res = await fetch(`${origin}/api/me`, { headers: { authorization: `Bearer ${key}` } });
  } catch (e) {
    throw new Error(`Could not reach ${origin}. Check the address, and that the server allows this origin (CORS).`, { cause: e });
  }
  if (res.status === 401 || res.status === 403) throw new Error('The server rejected that API key');
  if (!res.ok) throw new Error(`The server answered ${res.status} at ${origin}/api/me`);
  const me = await res.json().catch(() => ({}));
  return { origin, me };
}
