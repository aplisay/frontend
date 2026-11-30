import React from "react";
import { authClient, adoptSessionToken } from '../lib/better-auth';
import { getApiKey, getApiKeyLabel } from '../lib/api-key';
import { api } from '../lib/client';
import { primeMe } from './use-me';

const AuthContext = React.createContext();

// The server enforces verification (BETTER_AUTH_REQUIRE_EMAIL_VERIFICATION).
// This flag only drives the routing in this app.
const requireVerification = import.meta.env.REACT_APP_REQUIRE_EMAIL_VERIFICATION === "true";

// How often a waiting account asks whether it has been activated.
export const ACTIVATION_POLL_MS = 30000;

// Asks the server whether a signed-in account may use the API yet.
// A new account answers 403 until an admin activates it and its organisation.
// The answer also fills useMe(), so the app asks for /me once.
function useAccountBlocked(signedIn) {
  const [blocked, setBlocked] = React.useState(null); // null = not known yet
  React.useEffect(() => {
    if (!signedIn) { setBlocked(null); return undefined; }
    let alive = true;
    let timer;
    const check = async () => {
      let next = false;
      try {
        const { data } = await api.get('/me');
        primeMe(data);
      } catch (err) {
        const reason = err?.response?.data?.message;
        next = err?.response?.status === 403
          && (reason === 'account_pending' || reason === 'organisation_inactive');
      }
      if (!alive) return;
      setBlocked(next);
      if (next) timer = setTimeout(check, ACTIVATION_POLL_MS);
    };
    check();
    return () => { alive = false; clearTimeout(timer); };
  }, [signedIn]);
  return blocked;
}

// Two ways to be signed in: a saved API key, or a better-auth session.
// A saved key wins. A key the server rejects is dropped by lib/client.js.
function AuthProvider({ children }) {
  const { data, isPending, refetch } = authClient.useSession();
  // A static host with no API behind it answers every path with index.html,
  // which is not a session.
  const session = data?.user?.id ? data : null;
  const apiKey = getApiKey();
  // The client asks for the session again when the tab regains focus, and
  // reports pending while it does. Only the first wait counts as loading:
  // "loading" unmounts the whole app, which would clear a half-filled form.
  const settled = React.useRef(false);
  if (!isPending) settled.current = true;
  // Before anything that calls the API renders: an idempotent write.
  if (!apiKey) adoptSessionToken(session);
  const blocked = useAccountBlocked(!apiKey && !!session);

  let status;
  if (apiKey) status = "loggedIn";
  else if (isPending && !settled.current) status = "loading";
  else if (!session) status = "loggedOut";
  else if (requireVerification && !session.user?.emailVerified) status = "unverified";
  else if (blocked === null) status = "loading";
  else if (blocked) status = "inactive";
  else status = "loggedIn";

  const method = apiKey ? 'key' : session ? 'session' : null;
  const sessionUser = session?.user;
  const label = apiKey ? getApiKeyLabel() : '';
  const value = React.useMemo(() => ({
    status,
    method,
    user: method === 'key'
      ? { email: label, name: '', emailVerified: true }
      : sessionUser
        ? { email: sessionUser.email || '', name: sessionUser.name || '', emailVerified: !!sessionUser.emailVerified }
        : null,
    refetchSession: refetch,
  }), [status, method, label, sessionUser, refetch]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// { status, method, user, refetchSession }. status is one of loading,
// loggedOut, unverified, inactive or loggedIn. method is 'key', 'session' or null.
function useAuth() {
  const value = React.useContext(AuthContext);
  if (value === undefined)
    throw new Error("useAuth must be called within an AuthProvider");
  return value;
}

export { AuthProvider, useAuth };
