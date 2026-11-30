// Build settings for the sign-up pages. All are optional.

// The create-account form shows unless a build sets REACT_APP_SIGNUP_ENABLED=NO.
// The server is the real control: it only takes sign-ups when accounts are
// on, and a new account can do nothing until an admin activates it.
export const SIGNUP_ENABLED = import.meta.env.REACT_APP_SIGNUP_ENABLED !== 'NO';

// Only http(s) links are used, so a build setting cannot inject a script URL.
function httpUrl(value) {
  return /^https?:\/\//i.test(value || '') ? value : '';
}

// A page that says how to get access, linked from /signup when the form is off.
export const SIGNUP_CLOSED_URL = httpUrl(import.meta.env.REACT_APP_SIGNUP_CLOSED_URL);

// The operator's terms or privacy policy, linked under the create-account form.
export const PRIVACY_URL = httpUrl(import.meta.env.REACT_APP_PRIVACY_URL);

export const SIGNUP_CLOSED_MESSAGE = 'This server does not take new accounts here.';
