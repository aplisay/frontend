import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Box from '@mui/joy/Box';
import Button from '@mui/joy/Button';
import FormControl from '@mui/joy/FormControl';
import FormLabel from '@mui/joy/FormLabel';
import Input from '@mui/joy/Input';
import Link from '@mui/joy/Link';
import SignInLayout from '../layouts/SignInLayout';

import { resetPassword } from '../../api/auth-actions';

// Landing page for the Better-Auth password reset link. The backend reset
// callback redirects here with `?token=...` (or `?error=INVALID_TOKEN`). For an
// account with no password yet, this adds one to the existing user.
export default function ResetPassword({ setError }) {
  const [params] = useSearchParams();
  const token = params.get('token');
  const invalid = !token || !!params.get('error');

  const [done, setDone] = useState(false);

  const submitHandler = async (event) => {
    event.preventDefault();
    const elements = event.currentTarget.elements;
    const password = elements?.password?.value;
    const confirm = elements?.confirm?.value;
    if (!password || password !== confirm) {
      setError && setError('Passwords do not match');
      return;
    }
    try {
      await resetPassword({ token, newPassword: password });
      setDone(true);
    } catch (err) {
      setError && setError(`Password reset failed: ${err?.message || ''}`);
    }
  };

  const subtitle = done
    ? 'Your password has been set. You can now sign in.'
    : invalid
      ? 'This reset link is invalid or has expired.'
      : 'Choose a new password for your account.';

  return (
    <SignInLayout title="Set a new password" subtitle={subtitle}>
      {done && <Link href="/login" fontWeight="lg">Go to sign in</Link>}
      {!done && invalid &&
        <Link href="/password-reset" fontWeight="lg">Request a new reset link</Link>}
      {!done && !invalid &&
        <form onSubmit={submitHandler}>
          <FormControl required>
            <FormLabel>New password</FormLabel>
            <Input type="password" name="password" />
          </FormControl>
          <FormControl required>
            <FormLabel>Confirm password</FormLabel>
            <Input type="password" name="confirm" />
          </FormControl>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Link fontSize="sm" href="/login" fontWeight="lg">Back to sign in</Link>
          </Box>
          <Button type="submit" fullWidth>Set new password</Button>
        </form>}
    </SignInLayout>
  );
}
