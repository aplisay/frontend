import { useNavigate } from 'react-router-dom';
import Box from '@mui/joy/Box';
import Button from '@mui/joy/Button';
import FormControl from '@mui/joy/FormControl';
import FormLabel from '@mui/joy/FormLabel';
import Input from '@mui/joy/Input';
import Link from '@mui/joy/Link';
import Typography from '@mui/joy/Typography';
import SignInLayout from '../layouts/SignInLayout';
import { signUp } from '../../api/auth-actions';
import { PRIVACY_URL } from '../../lib/signup-policy';

export default function SignUp({ setError }) {
  const navigate = useNavigate();

  const onSubmit = async (event) => {
    event.preventDefault();
    const { email, password } = event.currentTarget.elements;
    try {
      await signUp({ email: email.value, password: password.value });
      navigate('/');
    } catch (err) {
      setError(`Sign up failed: ${err.message}`);
    }
  };

  return (
    <SignInLayout title="Create account" subtitle="with email address and password">
      <form onSubmit={onSubmit}>
        <FormControl required>
          <FormLabel>Email</FormLabel>
          <Input type="email" name="email" />
        </FormControl>
        <FormControl required>
          <FormLabel>Password</FormLabel>
          <Input type="password" name="password" />
        </FormControl>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Link fontSize="sm" href="/login" fontWeight="lg">
            Log in to existing account
          </Link>
          {PRIVACY_URL && <Link fontSize="sm" href={PRIVACY_URL} target="_blank" rel="noopener" fontWeight="lg">
            Terms &amp; Privacy policy
          </Link>}
        </Box>
        <Button type="submit" fullWidth>Create account</Button>
      </form>
      <Typography level="body2">
        A new account cannot be used until an admin of this server activates it.
      </Typography>
    </SignInLayout>
  );
}
