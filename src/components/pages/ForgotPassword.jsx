import { useNavigate } from 'react-router-dom';
import Box from '@mui/joy/Box';
import Button from '@mui/joy/Button';
import FormControl from '@mui/joy/FormControl';
import FormLabel from '@mui/joy/FormLabel';
import Input from '@mui/joy/Input';
import Link from '@mui/joy/Link';
import SignInLayout from '../layouts/SignInLayout';
import { requestPasswordReset } from '../../api/auth-actions';

export default function ForgotPassword({ setError }) {
  const navigate = useNavigate();

  const onSubmit = async (event) => {
    event.preventDefault();
    try {
      await requestPasswordReset(event.currentTarget.elements.email.value);
      navigate('/login');
    } catch (err) {
      setError(`Password reset failed: ${err.message}`);
    }
  };

  return (
    <SignInLayout title="Password reset" subtitle="Send email with password recovery link">
      <form onSubmit={onSubmit}>
        <FormControl required>
          <FormLabel>Email</FormLabel>
          <Input type="email" name="email" />
        </FormControl>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Link fontSize="sm" href="/login" fontWeight="lg">Back to sign in</Link>
        </Box>
        <Button type="submit" fullWidth>Send password reset</Button>
      </form>
    </SignInLayout>
  );
}
