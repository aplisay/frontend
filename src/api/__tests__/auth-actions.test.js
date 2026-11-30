import { page, signInWithKey, signOut, signUp, socialSignInOptions, signInWithProvider } from '../auth-actions';
import { authClient, clearSessionToken } from '../../lib/better-auth';
import { checkApiKey, getApiKey, setApiKey } from '../../lib/api-key';
import { backendOrigin, setBackendOrigin } from '../../lib/backend';
import { invalidateMe } from '../use-me';

vi.mock('../../lib/better-auth', () => ({
  authClient: { signIn: { social: vi.fn(), email: vi.fn() }, signOut: vi.fn(() => Promise.resolve()) },
  clearSessionToken: vi.fn(),
}));
vi.mock('../../lib/client', () => ({ api: { post: vi.fn() } }));
vi.mock('../use-me', () => ({ invalidateMe: vi.fn() }));
vi.mock('../../lib/api-key', async (importOriginal) => ({
  ...(await importOriginal()),
  checkApiKey: vi.fn(),
}));
vi.mock('../../lib/backend', () => ({
  backendOrigin: vi.fn(() => 'http://a.example.test'),
  setBackendOrigin: vi.fn(),
}));

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  vi.spyOn(page, 'assign').mockImplementation(() => {});
});

test('social sign-in returns to /login on refusal', () => {
  expect(socialSignInOptions('google', true)).toEqual({
    provider: 'google',
    callbackURL: window.location.origin,
    errorCallbackURL: `${window.location.origin}/login`,
  });
});

test('with sign-up off it asks the server for no new account', () => {
  expect(socialSignInOptions('github', false).additionalData).toEqual({ handoffSignUp: false });
});

test('a provider is named as better-auth names it', async () => {
  await signInWithProvider('github');
  expect(authClient.signIn.social).toHaveBeenCalledWith(expect.objectContaining({ provider: 'github' }));
});

test('signing out of a key drops the key and reloads at /login', async () => {
  setApiKey('k-1', 'ops@example.test');
  await signOut();
  expect(getApiKey()).toBe('');
  expect(page.assign).toHaveBeenCalledWith('/login');
  expect(authClient.signOut).not.toHaveBeenCalled();
  expect(invalidateMe).toHaveBeenCalled();
});

test('signing out of a session ends it and drops the stored token', async () => {
  await signOut();
  expect(authClient.signOut).toHaveBeenCalled();
  expect(clearSessionToken).toHaveBeenCalled();
  expect(page.assign).not.toHaveBeenCalled();
  expect(invalidateMe).toHaveBeenCalled();
});

test('the token is dropped even when the server sign-out fails', async () => {
  authClient.signOut.mockRejectedValueOnce(new Error('offline'));
  await expect(signOut()).rejects.toThrow('offline');
  expect(clearSessionToken).toHaveBeenCalled();
});

test('sign-up refuses when a build turns it off', async () => {
  await expect(signUp({ email: 'a@example.test', password: 'x' }, false)).rejects.toThrow(/does not take new accounts/);
});

test('a key for another server drops the old session token and saves the address', async () => {
  checkApiKey.mockResolvedValueOnce({ origin: 'http://b.example.test', me: { email: 'ops@example.test' } });
  await signInWithKey({ server: 'http://b.example.test', key: 'k-2' });
  expect(clearSessionToken).toHaveBeenCalled();
  expect(setBackendOrigin).toHaveBeenCalledWith('http://b.example.test');
  expect(getApiKey()).toBe('k-2');
  expect(page.assign).toHaveBeenCalledWith('/');
});

test('a key for the same server leaves the session token and address alone', async () => {
  checkApiKey.mockResolvedValueOnce({ origin: backendOrigin(), me: {} });
  await signInWithKey({ server: backendOrigin(), key: 'k-3' });
  expect(clearSessionToken).not.toHaveBeenCalled();
  expect(setBackendOrigin).not.toHaveBeenCalled();
});
