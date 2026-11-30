// Sign-in actions. None of them navigates: a page does that after the action,
// or AuthProvider's status change does it through the routes.
import { authClient, clearSessionToken } from '../lib/better-auth';
import { api } from '../lib/client';
import { SIGNUP_ENABLED, SIGNUP_CLOSED_MESSAGE } from '../lib/signup-policy';
import { getApiKey, setApiKey, clearApiKey, checkApiKey } from '../lib/api-key';
import { backendOrigin, setBackendOrigin } from '../lib/backend';
import { invalidateMe } from './use-me';

// Full page loads go through here so tests can watch them: jsdom cannot
// navigate, and window.location cannot be replaced.
export const page = { assign: (path) => window.location.assign(path) };

function unwrap(res, fallback) {
  if (res?.error) throw new Error(res.error.message || fallback);
  return res;
}

// Checks the key first, so a wrong key or address never gets saved. A full
// page load follows: the better-auth client and any open sockets were made
// for the old server address.
export async function signInWithKey({ server, key }) {
  const { origin, me } = await checkApiKey(server, key);
  if (origin !== backendOrigin()) {
    // A session token belongs to the old server. The better-auth client sends
    // it on every request, so it must not go to the new one.
    clearSessionToken();
    setBackendOrigin(origin);
  }
  setApiKey(key, me?.email || me?.name || me?.organisationName || '');
  page.assign('/');
}

export async function signInWithPassword({ email, password }) {
  return unwrap(await authClient.signIn.email({ email, password }), 'Login failed');
}

// Redirect flow: back to this app, or to /login?error=<code> when refused.
// With sign-up off, handoffSignUp: false asks the server not to make an
// account for an address it does not know.
export function socialSignInOptions(provider, signupEnabled = SIGNUP_ENABLED) {
  return {
    provider,
    callbackURL: window.location.origin,
    errorCallbackURL: `${window.location.origin}/login`,
    ...(signupEnabled ? {} : { additionalData: { handoffSignUp: false } }),
  };
}

// provider is 'google' or 'github'. The page leaves for the provider.
export async function signInWithProvider(provider) {
  return authClient.signIn.social(socialSignInOptions(provider));
}

// The server refuses better-auth's own sign-up route to browsers. Its public
// route is POST /api/users/signup, which makes an account that cannot use the
// API until an admin activates it.
export async function signUp({ email, password }, signupEnabled = SIGNUP_ENABLED) {
  // /signup shows no form when sign-up is off, so nothing should reach here.
  if (!signupEnabled) throw new Error(SIGNUP_CLOSED_MESSAGE);
  let data;
  try {
    ({ data } = await api.post('/users/signup', { email, password }));
  } catch (err) {
    throw new Error(err?.response?.data?.error || 'Sign up failed', { cause: err });
  }
  if (data?.status === 'already') throw new Error('That email address already has an account');
  // Sign in straight away, so the person lands on the waiting page.
  return signInWithPassword({ email, password });
}

export async function signOut() {
  invalidateMe();
  if (getApiKey()) {
    clearApiKey();
    page.assign('/login');
    return;
  }
  try { await authClient.signOut(); }
  finally { clearSessionToken(); }
}

export async function sendVerificationEmail(email) {
  if (!email) return undefined;
  return authClient.sendVerificationEmail({ email, callbackURL: window.location.origin });
}

// For an account with no password yet, completing the reset adds one. The
// emailed link comes back to redirectTo?token=...
export async function requestPasswordReset(email) {
  return unwrap(
    await authClient.requestPasswordReset({
      email,
      redirectTo: `${window.location.origin}/reset-password`,
    }),
    'Could not send reset email',
  );
}

export async function resetPassword({ token, newPassword }) {
  return unwrap(await authClient.resetPassword({ token, newPassword }), 'Password reset failed');
}
