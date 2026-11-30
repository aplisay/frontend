// Where the API server is. Resolved at run time, in this order:
// a value saved at sign-in, the build-time REACT_APP_BACKEND_SERVER, then the
// origin that serves this page (the app behind a proxy to the API).
const KEY = 'aplisay.backend';

export function normaliseOrigin(raw) {
  const text = String(raw || '').trim();
  if (!text) return '';
  const u = new URL(/^https?:\/\//i.test(text) ? text : `http://${text}`);
  const path = u.pathname.replace(/\/api\/?$/, '').replace(/\/+$/, '');
  return `${u.origin}${path}`;
}

function stored() {
  try { return localStorage.getItem(KEY) || ''; } catch { return ''; }
}

export function backendOrigin() {
  for (const candidate of [stored(), import.meta.env.REACT_APP_BACKEND_SERVER]) {
    try {
      const origin = normaliseOrigin(candidate);
      if (origin) return origin;
    } catch { /* fall through to the next candidate */ }
  }
  return window.location.origin;
}

export function setBackendOrigin(raw) {
  const origin = normaliseOrigin(raw);
  try {
    if (origin) localStorage.setItem(KEY, origin);
    else localStorage.removeItem(KEY);
  } catch { /* storage unavailable */ }
  return origin;
}

export function apiBase() {
  return `${backendOrigin()}/api`;
}

// Turns a socket path from the API into a full websocket URL.
export function socketUrl(path) {
  const u = new URL(backendOrigin());
  return `${u.protocol === 'https:' ? 'wss:' : 'ws:'}//${u.host}${path}`;
}
