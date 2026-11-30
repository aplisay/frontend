import { createAuthClient } from 'better-auth/react';
import { backendOrigin } from './backend';

// Better-Auth client, for servers that run with BETTER_AUTH_ENABLED=true.
//
// The bearer plugin returns the session token in the `set-auth-token` response
// header on sign-in; we persist it and replay it as `Authorization: Bearer` on
// both auth-client calls and API calls (see lib/client.js).
const TOKEN_KEY = 'better-auth.session_token';

export function getSessionToken() {
  try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
}
export function setSessionToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* ignore (private mode / SSR) */ }
}
// The client keeps the old session until it refetches, so a render after
// sign-out could adopt the token again. Never take back one that was dropped.
let dropped = '';
export function clearSessionToken() {
  dropped = getSessionToken() || dropped;
  setSessionToken('');
}

// A redirect sign-in (Google, GitHub) sets the session cookie on the API's
// origin, so no set-auth-token header ever reaches this app. The session
// response carries the token, so keep that one. True when it changed.
export function adoptSessionToken(session) {
  const token = session?.session?.token;
  if (!token || token === dropped || getSessionToken() === token) return false;
  setSessionToken(token);
  return true;
}

export const authClient = createAuthClient({
  // The better-auth server base; the client appends the /api/auth basePath.
  // Fixed when the page loads: sign-in reloads the page if the server changes.
  baseURL: backendOrigin(),
  fetchOptions: {
    // Send the stored bearer token on every auth-client request.
    auth: {
      type: 'Bearer',
      token: () => getSessionToken(),
    },
    // Capture/refresh the token from any successful auth response.
    onSuccess: (ctx) => {
      const token = ctx.response.headers.get('set-auth-token');
      if (token) setSessionToken(token);
    },
  },
});

// Whether the server has better-auth switched on. Asked once per page load.
let available;
export function betterAuthAvailable() {
  available ??= fetch(`${backendOrigin()}/api/auth/ok`)
    // Read the body: a static host answers 200 with index.html for any path.
    .then((res) => (res.ok ? res.json() : null))
    .then((body) => body?.ok === true)
    .catch(() => false);
  return available;
}
