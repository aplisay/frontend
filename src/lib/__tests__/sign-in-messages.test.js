import { oauthErrorMessage, passwordErrorMessage } from '../sign-in-messages';

describe('oauthErrorMessage', () => {
  test('an unknown address points at the old address, and at the closed-sign-up page when there is one', () => {
    expect(oauthErrorMessage('signup_disabled', { signupEnabled: true })).toMatch(/could not find an account/);
    expect(oauthErrorMessage('signup_disabled', { signupEnabled: false, closedUrl: 'https://example.com/access' }))
      .toMatch(/https:\/\/example\.com\/access/);
    expect(oauthErrorMessage('signup_disabled', { signupEnabled: false, closedUrl: '' })).not.toMatch(/https?:/);
  });

  test('a row that could not be linked points at a password reset', () => {
    for (const code of ['account_not_linked', 'account_exists_unlinked', 'unable_to_link_account', 'email_not_verified']) {
      expect(oauthErrorMessage(code)).toMatch(/Forgot your password/);
    }
  });

  test('anything else is a plain failure', () => {
    expect(oauthErrorMessage('state_not_found')).toBe('Sign-in failed. Please try again.');
  });
});

describe('passwordErrorMessage', () => {
  test('adds the reset hint to a wrong password while a notice is up', () => {
    expect(passwordErrorMessage('Invalid email or password', 'We changed sign-in')).toMatch(/forgot your password/i);
  });

  test('leaves the message alone without a notice, or for other errors', () => {
    expect(passwordErrorMessage('Invalid email or password', '')).toBe('Invalid email or password');
    expect(passwordErrorMessage('Too many requests', 'We changed sign-in')).toBe('Too many requests');
  });
});
