import { SIGNUP_ENABLED, SIGNUP_CLOSED_URL } from './signup-policy';

// Optional text above the sign-in form, for example while users move to a new
// sign-in system. Off when unset.
export const SIGNIN_NOTICE = import.meta.env.REACT_APP_SIGNIN_NOTICE || '';

const RESET = 'Use "Forgot your password?" to set a password for it.';

// better-auth sends the browser back to /login?error=<code> when an OAuth
// sign-in is refused. Codes from better-auth and from the server's own hooks.
export function oauthErrorMessage(code, { signupEnabled = SIGNUP_ENABLED, closedUrl = SIGNUP_CLOSED_URL } = {}) {
  switch (code) {
    case 'signup_disabled':
      return 'We could not find an account for this email address. Use the address you signed in with before, '
        + 'or reset your password with it.'
        + (!signupEnabled && closedUrl ? ` To ask for an account, see ${closedUrl}.` : '');
    case 'account_not_linked':
    case 'account_exists_unlinked':
    case 'unable_to_link_account':
    case 'email_not_verified':
      return `An account exists for this email address but we could not confirm it. ${RESET}`;
    default:
      return 'Sign-in failed. Please try again.';
  }
}

// While a notice is up, a wrong password also says how to set one: a user
// from before a sign-in change has none yet.
export function passwordErrorMessage(message, notice = SIGNIN_NOTICE) {
  const text = message || 'Sign-in failed.';
  if (notice && /invalid email or password/i.test(text)) {
    return 'Email or password is wrong. If you have not signed in since the change, '
      + `${RESET.charAt(0).toLowerCase()}${RESET.slice(1)}`;
  }
  return text;
}
