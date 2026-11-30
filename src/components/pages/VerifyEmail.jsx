import { useEffect, useRef } from 'react';
import Button from '@mui/joy/Button';
import SignInLayout from '../layouts/SignInLayout';
import { useAuth } from '../../api/auth';
import { sendVerificationEmail } from '../../api/auth-actions';

// How often the page asks whether the email link has been clicked.
export const VERIFY_POLL_MS = 5000;

// For a signed-in account whose email is not verified, when the build sets
// REACT_APP_REQUIRE_EMAIL_VERIFICATION. Sends the email once, then asks for
// the session until it says verified. AuthProvider then moves the app on.
export default function VerifyEmail({ setError }) {
  const { user, refetchSession } = useAuth();
  const email = user?.email;
  // A ref, not state: StrictMode runs effects twice and one email is enough.
  const sent = useRef(false);

  useEffect(() => {
    if (!sent.current) {
      sent.current = true;
      sendVerificationEmail(email).catch(() => {});
    }
    const timer = setInterval(
      () => refetchSession({ query: { disableCookieCache: true } }),
      VERIFY_POLL_MS,
    );
    return () => clearInterval(timer);
    // The email is read once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refetchSession]);

  const resend = async (event) => {
    event.preventDefault();
    try {
      await sendVerificationEmail(email);
    } catch (err) {
      setError(`Could not send the email: ${err.message}`);
    }
  };

  return (
    <SignInLayout title="Verify your account" subtitle="Check your email and click on the link to verify">
      <form onSubmit={resend}>
        <Button type="submit" fullWidth>Resend email</Button>
      </form>
    </SignInLayout>
  );
}
