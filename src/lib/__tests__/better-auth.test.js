import { adoptSessionToken, clearSessionToken, getSessionToken, setSessionToken } from '../better-auth';

beforeEach(() => setSessionToken(''));

test('keeps the token from a session that has none stored yet', () => {
  expect(adoptSessionToken({ session: { token: 'tok-1' }, user: {} })).toBe(true);
  expect(getSessionToken()).toBe('tok-1');
});

test('replaces a stale stored token, and leaves a matching one alone', () => {
  setSessionToken('old');
  expect(adoptSessionToken({ session: { token: 'new' } })).toBe(true);
  expect(getSessionToken()).toBe('new');
  expect(adoptSessionToken({ session: { token: 'new' } })).toBe(false);
});

test('does nothing without a session', () => {
  setSessionToken('kept');
  expect(adoptSessionToken(null)).toBe(false);
  expect(adoptSessionToken({ user: {} })).toBe(false);
  expect(getSessionToken()).toBe('kept');
});

test('does not take back a token dropped at sign-out', () => {
  setSessionToken('signed-out');
  clearSessionToken();
  expect(adoptSessionToken({ session: { token: 'signed-out' } })).toBe(false);
  expect(getSessionToken()).toBe('');
  expect(adoptSessionToken({ session: { token: 'next-sign-in' } })).toBe(true);
  expect(getSessionToken()).toBe('next-sign-in');
});
