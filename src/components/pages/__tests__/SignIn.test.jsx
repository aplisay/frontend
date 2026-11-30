import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SignIn, { socialProviders } from '../SignIn';
import { signInWithKey, signInWithPassword, signInWithProvider } from '../../../api/auth-actions';

let accounts = true;
vi.mock('../../../lib/better-auth', () => ({
  betterAuthAvailable: () => Promise.resolve(accounts),
}));
vi.mock('../../../api/auth-actions', () => ({
  signInWithKey: vi.fn(() => Promise.resolve()),
  signInWithPassword: vi.fn(() => Promise.resolve()),
  signInWithProvider: vi.fn(() => Promise.resolve()),
}));

async function renderSignIn(props = {}, path = '/login') {
  const setError = vi.fn();
  render(<MemoryRouter initialEntries={[path]}><SignIn setError={setError} providers={[]} {...props} /></MemoryRouter>);
  await act(async () => {});
  return setError;
}

beforeEach(() => {
  accounts = true;
  vi.clearAllMocks();
});

test('without accounts on the server only the key form shows', async () => {
  accounts = false;
  await renderSignIn();
  expect(screen.getByRole('button', { name: 'Sign in with API key' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Log in' })).toBeNull();
});

test('the key form signs in with the trimmed key', async () => {
  await renderSignIn();
  fireEvent.change(screen.getByLabelText(/^API server/), { target: { value: 'http://localhost:4000' } });
  fireEvent.change(screen.getByLabelText(/^API key/), { target: { value: '  k-1 ' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Sign in with API key' })); });
  expect(signInWithKey).toHaveBeenCalledWith({ server: 'http://localhost:4000', key: 'k-1' });
});

test('a refused key shows why', async () => {
  signInWithKey.mockRejectedValueOnce(new Error('The server rejected that API key'));
  const setError = await renderSignIn();
  fireEvent.change(screen.getByLabelText(/^API key/), { target: { value: 'bad' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Sign in with API key' })); });
  expect(setError).toHaveBeenCalledWith('Sign in failed: The server rejected that API key');
});

test('the account form signs in with email and password', async () => {
  await renderSignIn();
  fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: 'ann@example.test' } });
  fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: 'pw' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Log in' })); });
  expect(signInWithPassword).toHaveBeenCalledWith({ email: 'ann@example.test', password: 'pw' });
});

test('a provider button names the provider as better-auth does', async () => {
  await renderSignIn({ providers: socialProviders('GitHub, nope') });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Log in with GitHub' })); });
  expect(signInWithProvider).toHaveBeenCalledWith('github');
});

test('a refused OAuth sign-in shows its message', async () => {
  const setError = await renderSignIn({}, '/login?error=account_not_linked');
  expect(setError).toHaveBeenCalledWith(expect.stringMatching(/An account exists for this email address/));
});
