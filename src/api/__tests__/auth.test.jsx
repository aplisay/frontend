import { act, render, screen } from '@testing-library/react';
import { AuthProvider, useAuth, ACTIVATION_POLL_MS } from '../auth';

import { api } from '../../lib/client';
import { primeMe } from '../use-me';
import { setApiKey } from '../../lib/api-key';

let session;
vi.mock('../../lib/better-auth', () => ({
  authClient: { useSession: vi.fn(() => session) },
  adoptSessionToken: vi.fn(),
}));
vi.mock('../../lib/client', () => ({ api: { get: vi.fn() } }));
vi.mock('../use-me', () => ({ primeMe: vi.fn() }));

const refetch = vi.fn();
const signedIn = (user = {}) => ({
  data: { user: { id: 'u1', email: 'ann@example.test', name: 'Ann', emailVerified: true, ...user }, session: { token: 't' } },
  isPending: false,
  refetch,
});

function Show() {
  const { status, method, user } = useAuth();
  return <p>{`${status}|${method}|${user?.email ?? ''}`}</p>;
}
const renderAuth = () => render(<AuthProvider><Show /></AuthProvider>);

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  session = { data: null, isPending: false, refetch };
});

test('a saved key signs in without asking for /me', () => {
  setApiKey('k-1', 'ops@example.test');
  renderAuth();
  expect(screen.getByText('loggedIn|key|ops@example.test')).toBeInTheDocument();
  expect(api.get).not.toHaveBeenCalled();
});

test('no key and no session is signed out', () => {
  renderAuth();
  expect(screen.getByText('loggedOut|null|')).toBeInTheDocument();
});

test('the first session wait is loading', () => {
  session = { data: null, isPending: true, refetch };
  renderAuth();
  expect(screen.getByText('loading|null|')).toBeInTheDocument();
});

test('a page of HTML from a static host is not a session', () => {
  session = { data: '<!doctype html>', isPending: false, refetch };
  renderAuth();
  expect(screen.getByText('loggedOut|null|')).toBeInTheDocument();
});

test('a session the server serves is signed in, and fills the /me cache', async () => {
  session = signedIn();
  api.get.mockResolvedValue({ data: { id: 'u1', isAdmin: true } });
  renderAuth();
  expect(screen.getByText('loading|session|ann@example.test')).toBeInTheDocument();
  expect(await screen.findByText('loggedIn|session|ann@example.test')).toBeInTheDocument();
  expect(primeMe).toHaveBeenCalledWith({ id: 'u1', isAdmin: true });
});

test('an account waiting for activation is inactive, and asks again', async () => {
  vi.useFakeTimers();
  try {
    session = signedIn();
    api.get.mockRejectedValue({ response: { status: 403, data: { message: 'account_pending' } } });
    renderAuth();
    await act(async () => {});
    expect(screen.getByText('inactive|session|ann@example.test')).toBeInTheDocument();

    api.get.mockResolvedValue({ data: { id: 'u1' } });
    await act(async () => { vi.advanceTimersByTime(ACTIVATION_POLL_MS); });
    expect(screen.getByText('loggedIn|session|ann@example.test')).toBeInTheDocument();
  } finally {
    vi.useRealTimers();
  }
});

test('an unverified account is held back when the build asks for verification', async () => {
  vi.stubEnv('REACT_APP_REQUIRE_EMAIL_VERIFICATION', 'true');
  vi.resetModules();
  try {
    const auth = await import('../auth');
    const { authClient: client } = await import('../../lib/better-auth');
    client.useSession.mockImplementation(() => signedIn({ emailVerified: false }));
    function ShowFresh() {
      const { status } = auth.useAuth();
      return <p>{status}</p>;
    }
    render(<auth.AuthProvider><ShowFresh /></auth.AuthProvider>);
    expect(screen.getByText('unverified')).toBeInTheDocument();
  } finally {
    vi.unstubAllEnvs();
  }
});

test('useAuth outside the provider says so', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => render(<Show />)).toThrow(/within an AuthProvider/);
});
