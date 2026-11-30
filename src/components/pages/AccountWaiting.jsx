import Box from '@mui/joy/Box';
import Button from '@mui/joy/Button';
import Typography from '@mui/joy/Typography';
import { useAuth } from '../../api/auth';
import { signOut } from '../../api/auth-actions';

// Shown to a signed-in account the server will not serve yet. api/auth.jsx
// asks the server again every 30 seconds and leaves this page once it may.
export default function AccountWaiting() {
  const email = useAuth().user?.email;
  return (
    <Box
      component="main"
      sx={{
        pt: 'calc(var(--Header-height) + 64px)',
        px: 2,
        mx: 'auto',
        maxWidth: 480,
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
      }}
    >
      <Typography component="h1" level="h3">Waiting for activation</Typography>
      <Typography>
        {email ? `The account ${email} exists, but` : 'Your account exists, but'} an admin of this server has
        not activated it yet. Ask them to activate it and put it in an organisation.
      </Typography>
      <Typography level="body-sm">
        This page checks every 30 seconds. It can take a minute after activation.
      </Typography>
      <Button variant="outlined" color="neutral" onClick={signOut} sx={{ alignSelf: 'flex-start' }}>
        Log out
      </Button>
    </Box>
  );
}
