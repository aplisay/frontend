import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Box from '@mui/joy/Box';
import Button from '@mui/joy/Button';
import Divider from '@mui/joy/Divider';
import FormControl from '@mui/joy/FormControl';
import FormLabel from '@mui/joy/FormLabel';
import Input from '@mui/joy/Input';
import Link from '@mui/joy/Link';
import Typography from '@mui/joy/Typography';
import GoogleIcon from '@mui/icons-material/Google';
import GitHubIcon from '@mui/icons-material/GitHub';
import SignInLayout from '../layouts/SignInLayout';
import { signInWithKey, signInWithPassword, signInWithProvider } from '../../api/auth-actions';
import { SIGNUP_ENABLED } from '../../lib/signup-policy';
import { backendOrigin } from '../../lib/backend';
import { betterAuthAvailable } from '../../lib/better-auth';
import { SIGNIN_NOTICE, oauthErrorMessage, passwordErrorMessage } from '../../lib/sign-in-messages';

const allProviders = {
  google: { id: 'google', name: 'Google', icon: <GoogleIcon /> },
  github: { id: 'github', name: 'GitHub', icon: <GitHubIcon /> },
};

// Social sign-in needs the provider set up on the server, which this app
// cannot see. A build names the ones to show: REACT_APP_SOCIAL_LOGIN=google,github
export function socialProviders(setting = import.meta.env.REACT_APP_SOCIAL_LOGIN) {
  return (setting || '')
    .split(',')
    .map((id) => allProviders[id.trim().toLowerCase()])
    .filter(Boolean);
}

export default function SignIn({ setError, providers = socialProviders() }) {
  const navigate = useNavigate();
  // null while the server is being asked whether it has user accounts.
  const [accounts, setAccounts] = useState(null);
  const [checkingKey, setCheckingKey] = useState(false);
  const [params] = useSearchParams();
  const oauthError = params.get('error');

  useEffect(() => {
    if (oauthError && setError) setError(oauthErrorMessage(oauthError));
  }, [oauthError, setError]);

  useEffect(() => {
    let alive = true;
    betterAuthAvailable().then((ok) => { alive && setAccounts(ok); });
    return () => { alive = false; };
  }, []);

  const onKey = async (event) => {
    event.preventDefault();
    const { server, apiKey } = event.currentTarget.elements;
    setCheckingKey(true);
    try {
      await signInWithKey({ server: server.value, key: apiKey.value.trim() });
    } catch (err) {
      setError(`Sign in failed: ${err.message}`);
      setCheckingKey(false);
    }
  };

  const onPassword = async (event) => {
    event.preventDefault();
    const { email, password } = event.currentTarget.elements;
    try {
      await signInWithPassword({ email: email.value, password: password.value });
      navigate('/');
    } catch (err) {
      setError(`Sign in failed: ${passwordErrorMessage(err.message)}`);
    }
  };

  const onProvider = async (provider) => {
    try {
      await signInWithProvider(provider);
    } catch (err) {
      setError(`Sign in failed: ${err.message}`);
    }
  };

  return (
    <SignInLayout title="Sign in" subtitle={`with an API key${accounts ? ', or with your account' : ''}`}>
      {SIGNIN_NOTICE && <Typography level="body-sm" variant="soft" color="primary" sx={{ p: 1.5, borderRadius: 'sm', whiteSpace: 'pre-line' }}>
        {SIGNIN_NOTICE}
      </Typography>}
      <form onSubmit={onKey}>
        <FormControl required>
          <FormLabel>API server</FormLabel>
          <Input type="text" name="server" defaultValue={backendOrigin()} />
        </FormControl>
        <FormControl required>
          <FormLabel>API key</FormLabel>
          <Input type="password" name="apiKey" autoComplete="off" />
        </FormControl>
        <Typography level="body-sm">
          On your own server, the first key is BOOTSTRAP_API_KEY in its .env file. The key is kept in this browser until you log out.
        </Typography>
        <Button type="submit" fullWidth loading={checkingKey}>
          Sign in with API key
        </Button>
      </form>
      {/* The account form needs user accounts on the server. */}
      {accounts && <>
        <Divider>or</Divider>
        <form onSubmit={onPassword}>
          <FormControl required>
            <FormLabel>Email</FormLabel>
            <Input type="email" name="email" />
          </FormControl>
          <FormControl required>
            <FormLabel>Password</FormLabel>
            <Input type="password" name="password" />
          </FormControl>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            {/* With sign-up off, /signup explains how to get an account. */}
            <Link fontSize="sm" href="/signup" fontWeight="lg">
              {SIGNUP_ENABLED ? 'Create Account' : 'Need an account?'}
            </Link>
            <Link fontSize="sm" href="/password-reset" fontWeight="lg">
              Forgot your password?
            </Link>
          </Box>
          <Button type="submit" fullWidth>Log in</Button>
        </form>
        {providers.length > 0 && <>
          <Divider>or</Divider>
          {providers.map((provider) => (
            <Button
              key={provider.id}
              variant="outlined"
              color="neutral"
              fullWidth
              startDecorator={provider.icon}
              onClick={() => onProvider(provider.id)}>
              Log in with {provider.name}
            </Button>
          ))}
        </>}
      </>}
    </SignInLayout>
  );
}
