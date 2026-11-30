import Box from '@mui/joy/Box';
import Button from '@mui/joy/Button';
import Link from '@mui/joy/Link';
import Typography from '@mui/joy/Typography';
import SidePanelPage from '../layouts/SidePanelPage';

import { SIGNUP_CLOSED_URL } from '../../lib/signup-policy';

// Where /signup lands when a build turns the create-account form off.
export default function SignupClosed() {
  return (<SidePanelPage component="main"
    sx={{
      my: 'auto',
      py: 2,
      pb: 5,
      display: 'flex',
      flexDirection: 'column',
      gap: 2,
      width: 400,
      maxWidth: '100%',
      mx: 'auto',
      borderRadius: 'sm',
    }}>
    <div>
      <Typography component="h1" fontSize="xl2" fontWeight="lg">
        New accounts are closed
      </Typography>
      <Typography level="body2" sx={{ my: 1 }}>
        This server does not take new accounts here. Ask the person who runs
        it for an account or an API key.
      </Typography>
    </div>

    {SIGNUP_CLOSED_URL && (
      <Link href={SIGNUP_CLOSED_URL} target="_blank" rel="noopener" underline="none">
        <Button size="lg" fullWidth>
          How to get access
        </Button>
      </Link>
    )}

    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <Link fontSize="sm" href="/login" fontWeight="lg">
        Sign in
      </Link>
      <Link fontSize="sm" href="/password-reset" fontWeight="lg">
        Forgot your password?
      </Link>
    </Box>

  </SidePanelPage>);
}
