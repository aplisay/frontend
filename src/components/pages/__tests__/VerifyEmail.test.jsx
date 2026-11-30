import { StrictMode } from 'react';
import { act, render, screen } from '@testing-library/react';
import VerifyEmail, { VERIFY_POLL_MS } from '../VerifyEmail';

const refetch = vi.fn();
const sendEmail = vi.fn(() => Promise.resolve());

vi.mock('../../../api/auth', () => ({
  useAuth: () => ({ user: { email: 'ann@example.test' }, refetchSession: refetch }),
}));
vi.mock('../../../api/auth-actions', () => ({
  sendVerificationEmail: (...args) => sendEmail(...args),
}));

beforeEach(() => {
  vi.useFakeTimers();
  refetch.mockClear();
  sendEmail.mockClear();
});
afterEach(() => vi.useRealTimers());

test('sends one email and asks for the session again until the page goes', async () => {
  const { unmount } = render(<StrictMode><VerifyEmail setError={() => {}} /></StrictMode>);
  await act(async () => {});

  expect(screen.getByText(/Verify your account/)).toBeInTheDocument();
  expect(sendEmail).toHaveBeenCalledTimes(1);
  expect(sendEmail).toHaveBeenCalledWith('ann@example.test');

  await act(async () => { vi.advanceTimersByTime(VERIFY_POLL_MS * 2); });
  expect(refetch).toHaveBeenCalledTimes(2);
  expect(refetch).toHaveBeenCalledWith({ query: { disableCookieCache: true } });

  unmount();
  await act(async () => { vi.advanceTimersByTime(VERIFY_POLL_MS * 3); });
  expect(refetch).toHaveBeenCalledTimes(2);
});

test('the button sends the email again', async () => {
  render(<VerifyEmail setError={() => {}} />);
  await act(async () => {});
  await act(async () => { screen.getByRole('button', { name: 'Resend email' }).click(); });
  expect(sendEmail).toHaveBeenCalledTimes(2);
});
